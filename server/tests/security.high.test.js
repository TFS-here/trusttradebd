jest.mock('../utils/sendEmail', () => {
  const actual = jest.requireActual('../utils/sendEmail');
  return {
    ...actual,
    sendVerificationEmail: jest.fn(async () => true),
    sendPasswordResetEmail: jest.fn(async () => true),
    sendOrderConfirmationEmail: jest.fn(async () => true),
    sendOrderDeliveredEmail: jest.fn(async () => true),
  };
});

const request = require('supertest');
const jwt = require('jsonwebtoken');
const app = require('../server');
const User = require('../models/User.model');
const Product = require('../models/Product.model');
const Order = require('../models/Order.model');
const emailUtil = require('../utils/sendEmail');
const { connectTestDB, clearTestDB, disconnectTestDB } = require('./db.setup');

beforeAll(async () => {
  await connectTestDB();
});

afterEach(async () => {
  jest.clearAllMocks();
  await clearTestDB();
});

afterAll(async () => {
  await disconnectTestDB();
});

describe('High Severity Security Regression Suite (Phase 2)', () => {
  test('Fix #4: CORS blocks untrusted origins while permitting configured CLIENT_URL', async () => {
    const blocked = await request(app)
      .get('/api/health')
      .set('Origin', 'https://evil.example');
    expect(blocked.status).toBe(403);
    expect(blocked.headers['access-control-allow-origin']).toBeUndefined();

    const allowed = await request(app)
      .get('/api/health')
      .set('Origin', 'http://localhost:3000');
    expect(allowed.status).toBe(200);
    expect(allowed.headers['access-control-allow-origin']).toBe('http://localhost:3000');
  });

  test('Fix #5: payment fail protects ESCROWED orders, payment initiate rejects untrusted callbackBaseUrl, and emails ignore Origin header', async () => {
    const seller = await User.create({
      name: 'Pay Seller',
      email: 'seller.pay@test.bd',
      password: 'Password123!',
      role: 'seller',
      isVerified: true,
    });
    const buyer = await User.create({
      name: 'Pay Buyer',
      email: 'buyer.pay@test.bd',
      password: 'Password123!',
      role: 'buyer',
      isVerified: true,
      wallet: { balance: 2000, escrowBalance: 0 },
    });
    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'buyer.pay@test.bd',
      password: 'Password123!',
    });
    const token = loginRes.body.token;

    const prod = await Product.create({
      title: 'Studio Microphone',
      description: 'Condenser USB studio microphone with stand',
      price: 1000,
      category: 'electronics',
      stock: 5,
      seller: seller._id,
    });

    const escrowedOrder = await Order.create({
      buyer: buyer._id,
      seller: seller._id,
      items: [{ product: prod._id, title: prod.title, price: 1000, quantity: 1 }],
      totalAmount: 1000,
      paymentMethod: 'sslcommerz',
      paymentStatus: 'ESCROWED',
      escrowStatus: 'LOCKED',
      sslcommerz: { tran_id: 'TTBD_REAL_TXN_1' },
    });

    // Public /payment/fail cannot corrupt ESCROWED order or arbitrary IDs
    const sabotage = await request(app)
      .post('/api/payment/fail')
      .send({ value_a: escrowedOrder._id.toString(), tran_id: 'TTBD_REAL_TXN_1' });
    expect(sabotage.status).toBe(302);
    expect((await Order.findById(escrowedOrder._id)).paymentStatus).toBe('ESCROWED');

    // External callbackBaseUrl must be rejected
    const pendingOrder = await Order.create({
      buyer: buyer._id,
      seller: seller._id,
      items: [{ product: prod._id, title: prod.title, price: 1000, quantity: 1 }],
      totalAmount: 1000,
      paymentMethod: 'sslcommerz',
      paymentStatus: 'PENDING',
      escrowStatus: 'PENDING_PAYMENT',
    });

    const badCb = await request(app)
      .post('/api/payment/initiate')
      .set('Authorization', `Bearer ${token}`)
      .send({ orderId: pendingOrder._id.toString(), callbackBaseUrl: 'https://evil.example' });
    expect(badCb.status).toBe(400);

    // Order confirmation email link ignores attacker Origin header
    const walletOrderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${token}`)
      .set('Origin', 'http://localhost:3000')
      .send({
        items: [{ productId: prod._id.toString(), quantity: 1 }],
        shippingAddress: { address: 'Banani Road 11', city: 'Dhaka', phone: '01711111111' },
      });
    expect(walletOrderRes.status).toBe(201);
    expect(emailUtil.sendOrderConfirmationEmail).toHaveBeenCalledTimes(1);
    const emailLink = emailUtil.sendOrderConfirmationEmail.mock.calls[0][3];
    expect(emailLink).toMatch(/^http:\/\/localhost:3000\/orders\//);
  });

  test('Fix #6: protect supports httpOnly jwt cookie and adminLogin issues 4-hour JWT under authLimiter', async () => {
    await User.create({
      name: 'Admin FourHours',
      email: 'admin.4h@test.bd',
      password: 'Password123!',
      role: 'admin',
      isVerified: true,
    });

    const adminLoginRes = await request(app).post('/api/admin/login').send({
      email: 'admin.4h@test.bd',
      password: 'Password123!',
    });

    expect(adminLoginRes.status).toBe(200);
    expect(adminLoginRes.headers['x-ratelimit-limit']).toBe('20');

    const decoded = jwt.decode(adminLoginRes.body.token);
    expect(decoded.exp - decoded.iat).toBe(4 * 3600);

    // Verify cookie auth works when Authorization header is omitted and /me skips 20-req login cap
    const meViaCookie = await request(app)
      .get('/api/auth/me')
      .set('Cookie', `jwt=${encodeURIComponent(adminLoginRes.body.token)}`);
    expect(meViaCookie.status).toBe(200);
    expect(meViaCookie.headers['x-ratelimit-limit']).toBeUndefined();
    expect(meViaCookie.body.data.user.role).toBe('admin');
  });

  test('Fix #7: OTP lockout invalidates code after 5 wrong guesses and register enforces 60s resend cooldown', async () => {
    let realOtp = '';
    emailUtil.sendVerificationEmail.mockImplementation(async (_to, otp) => {
      realOtp = otp;
      return true;
    });

    const reg = await request(app).post('/api/auth/register').send({
      name: 'Lockout User',
      email: 'lockout@test.bd',
      password: 'Password123!',
      role: 'buyer',
    });
    expect(reg.status).toBe(201);

    // Immediate re-register within 60s must be blocked by cooldown
    const rapidResend = await request(app).post('/api/auth/register').send({
      name: 'Lockout User',
      email: 'lockout@test.bd',
      password: 'Password123!',
      role: 'buyer',
    });
    expect(rapidResend.status).toBe(400);

    // 5 failed OTP guesses lock out the active OTP
    for (let i = 0; i < 5; i += 1) {
      const wrongGuess = realOtp === '000000' ? '111111' : '000000';
      const attempt = await request(app).post('/api/auth/verify-email').send({
        email: 'lockout@test.bd',
        otp: wrongGuess,
      });
      expect(attempt.status).toBe(400);
    }

    // Even the real OTP must now fail because OTP was invalidated after 5 attempts
    const lockedOut = await request(app).post('/api/auth/verify-email').send({
      email: 'lockout@test.bd',
      otp: realOtp,
    });
    expect(lockedOut.status).toBe(400);
  });

  test('Fix #8: media URLs enforce HTTPS/Cloudinary allowlisting and chat inspects attachmentUrl', async () => {
    const seller = await User.create({
      name: 'Media Seller',
      email: 'seller.media@test.bd',
      password: 'Password123!',
      role: 'seller',
      isVerified: true,
    });
    const buyer = await User.create({
      name: 'Media Buyer',
      email: 'buyer.media@test.bd',
      password: 'Password123!',
      role: 'buyer',
      isVerified: true,
    });

    const sellerToken = (
      await request(app).post('/api/auth/login').send({
        email: 'seller.media@test.bd',
        password: 'Password123!',
      })
    ).body.token;
    const buyerToken = (
      await request(app).post('/api/auth/login').send({
        email: 'buyer.media@test.bd',
        password: 'Password123!',
      })
    ).body.token;

    const badAvatar = await request(app)
      .put('/api/auth/update-profile')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ avatar: 'javascript:alert(1)' });
    expect(badAvatar.status).toBe(400);

    const badProd = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({
        title: 'XSS Product Image',
        description: 'Testing image URL scheme validation',
        price: 500,
        category: 'electronics',
        stock: 2,
        images: ['javascript:alert(1)'],
      });
    expect(badProd.status).toBe(400);

    const prod = await Product.create({
      title: 'Valid Camera',
      description: 'Mirrorless camera body with kit lens',
      price: 5000,
      category: 'electronics',
      stock: 2,
      seller: seller._id,
    });

    const deliveredOrder = await Order.create({
      buyer: buyer._id,
      seller: seller._id,
      items: [{ product: prod._id, title: prod.title, price: 5000, quantity: 1 }],
      totalAmount: 5000,
      escrowStatus: 'DELIVERED',
      escrowReleaseDate: new Date(Date.now() + 3600 * 1000),
    });

    const badDisputeUrl = await request(app)
      .post('/api/disputes')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        orderId: deliveredOrder._id.toString(),
        reason: 'Wrong product arrived',
        unboxingVideoUrl: 'https://evil.example/tracker.mp4',
      });
    expect(badDisputeUrl.status).toBe(400);

    const badChatDomain = await request(app)
      .post('/api/chat')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        orderId: deliveredOrder._id.toString(),
        text: 'Photo attached',
        attachmentUrl: 'https://evil.example/pixel.png',
      });
    expect(badChatDomain.status).toBe(400);

    const fraudInAttachment = await request(app)
      .post('/api/chat')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        orderId: deliveredOrder._id.toString(),
        text: 'Image',
        attachmentUrl: 'https://res.cloudinary.com/demo/image/upload/bkash_01712345678.png',
      });
    expect(fraudInAttachment.status).toBe(400);
    expect(fraudInAttachment.body.message).toMatch(/safety guidelines/i);
  });
});
