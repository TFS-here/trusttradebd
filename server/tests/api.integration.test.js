const request = require('supertest');
const app = require('../server');
const User = require('../models/User.model');
const Product = require('../models/Product.model');
const Order = require('../models/Order.model');
const pathaoService = require('../services/pathao.service');
const { connectTestDB, clearTestDB, disconnectTestDB } = require('./db.setup');

beforeAll(async () => {
  await connectTestDB();
});

afterEach(async () => {
  jest.restoreAllMocks();
  await clearTestDB();
});

afterAll(async () => {
  await disconnectTestDB();
});

const registerAndLogin = async ({ name, email, role = 'buyer', balance = 0 }) => {
  const user = await User.create({
    name,
    email,
    password: 'Password123!',
    role,
    isVerified: true,
    wallet: { balance, escrowBalance: 0 },
  });

  const loginRes = await request(app).post('/api/auth/login').send({
    email,
    password: 'Password123!',
  });

  return { token: loginRes.body.token, userId: user._id.toString() };
};

describe('Auth & Role-Based Access Control (RBAC)', () => {
  test('POST /api/auth/register creates unverified user and returns pending OTP status', async () => {
    const emailUtil = require('../utils/sendEmail');
    jest.spyOn(emailUtil, 'sendVerificationEmail').mockResolvedValue(true);

    const res = await request(app).post('/api/auth/register').send({
      name: 'New Student',
      email: 'student.new@test.bd',
      password: 'Password123!',
      role: 'buyer',
    });

    expect(res.status).toBe(201);
    expect(res.body.status).toBe('pending');
    expect(res.body.data.email).toBe('student.new@test.bd');
  });

  test('rejects unauthenticated access to protected routes with 401', async () => {
    const res = await request(app).get('/api/orders');
    expect(res.status).toBe(401);
  });

  test('prevents buyer from creating a product (403 Forbidden)', async () => {
    const { token } = await registerAndLogin({
      name: 'Buyer RBAC',
      email: 'buyer.rbac@test.bd',
      role: 'buyer',
    });

    const res = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${token}`)
      .send({
        title: 'Unauthorized Product',
        description: 'Should be blocked by roleGuard',
        price: 500,
        category: 'electronics',
        stock: 5,
      });

    expect(res.status).toBe(403);
  });
});

describe('End-to-End Wallet Order, Escrow, Cancel & Dispute Flows', () => {
  test('full happy path: create product -> place wallet order -> ship -> confirm delivery -> RELEASED', async () => {
    jest.spyOn(pathaoService, 'createConsignment').mockResolvedValue('PATHAO-TEST-001');

    const seller = await registerAndLogin({
      name: 'Seller Demo',
      email: 'seller.flow@test.bd',
      role: 'seller',
    });
    const buyer = await registerAndLogin({
      name: 'Buyer Demo',
      email: 'buyer.flow@test.bd',
      role: 'buyer',
      balance: 2000,
    });

    // Seller creates product
    const prodRes = await request(app)
      .post('/api/products')
      .set('Authorization', `Bearer ${seller.token}`)
      .send({
        title: 'Wireless Mouse',
        description: 'Ergonomic 2.4GHz wireless mouse in box',
        price: 1000,
        category: 'electronics',
        stock: 3,
      });
    expect(prodRes.status).toBe(201);
    const productId = prodRes.body.data.product._id;

    // Buyer places wallet order (qty 1 -> 1000 BDT)
    const orderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${buyer.token}`)
      .send({
        items: [{ productId, quantity: 1 }],
        shippingAddress: {
          fullName: 'Buyer Demo',
          address: 'House 12, Road 4, Dhanmondi',
          city: 'Dhaka',
          phone: '01711000000',
        },
      });
    expect(orderRes.status).toBe(201);
    const orderId = orderRes.body.data.order._id;
    expect(orderRes.body.data.order.escrowStatus).toBe('LOCKED');

    // Verify stock decremented & wallet balance split accurately
    const updatedProduct = await Product.findById(productId);
    expect(updatedProduct.stock).toBe(2);

    const balRes = await request(app)
      .get('/api/wallet/balance')
      .set('Authorization', `Bearer ${buyer.token}`);
    expect(balRes.body.data.wallet.balance).toBe(1000);
    expect(balRes.body.data.wallet.escrowBalance).toBe(1000);
    expect(balRes.body.data.wallet.availableBalance).toBe(1000);

    // Seller ships order
    const shipRes = await request(app)
      .patch(`/api/orders/${orderId}/ship`)
      .set('Authorization', `Bearer ${seller.token}`)
      .send({ note: 'Handed over to Pathao' });
    expect(shipRes.status).toBe(200);
    expect(shipRes.body.data.order.escrowStatus).toBe('SHIPPED');
    expect(shipRes.body.data.order.trackingNumber).toBe('PATHAO-TEST-001');

    // Buyer confirms delivery -> funds released (2.5% fee = 25, seller gets 975)
    const confirmRes = await request(app)
      .patch(`/api/orders/${orderId}/confirm-delivery`)
      .set('Authorization', `Bearer ${buyer.token}`);
    expect(confirmRes.status).toBe(200);
    expect(confirmRes.body.data.order.escrowStatus).toBe('RELEASED');
    expect(confirmRes.body.data.order.sellerReceives).toBe(975);

    const sellerDoc = await User.findById(seller.userId);
    expect(sellerDoc.wallet.balance).toBe(975);
  });

  test('buyer cancels LOCKED order -> REFUNDED and stock restored', async () => {
    const seller = await registerAndLogin({
      name: 'Seller Cancel',
      email: 'seller.cancel@test.bd',
      role: 'seller',
    });
    const buyer = await registerAndLogin({
      name: 'Buyer Cancel',
      email: 'buyer.cancel@test.bd',
      role: 'buyer',
      balance: 1500,
    });

    const prod = await Product.create({
      title: 'USB-C Hub',
      description: '7-in-1 aluminum USB-C adapter',
      price: 500,
      category: 'electronics',
      stock: 4,
      seller: seller.userId,
    });

    const orderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${buyer.token}`)
      .send({
        items: [{ productId: prod._id, quantity: 2 }],
        shippingAddress: {
          address: 'Banani',
          city: 'Dhaka',
          phone: '01811000000',
        },
      });
    expect(orderRes.status).toBe(201);
    const orderId = orderRes.body.data.order._id;

    const cancelRes = await request(app)
      .patch(`/api/orders/${orderId}/cancel`)
      .set('Authorization', `Bearer ${buyer.token}`);
    expect(cancelRes.status).toBe(200);
    expect(cancelRes.body.data.order.escrowStatus).toBe('REFUNDED');

    const refreshedBuyer = await User.findById(buyer.userId);
    expect(refreshedBuyer.wallet.balance).toBe(1500);
    expect(refreshedBuyer.wallet.escrowBalance).toBe(0);

    const refreshedProd = await Product.findById(prod._id);
    expect(refreshedProd.stock).toBe(4);
  });

  test('dispute flow: buyer submits dispute on DELIVERED order -> admin resolves in buyer favor', async () => {
    const seller = await registerAndLogin({
      name: 'Seller Dispute',
      email: 'seller.dispute@test.bd',
      role: 'seller',
      balance: 200,
    });
    const buyer = await registerAndLogin({
      name: 'Buyer Dispute',
      email: 'buyer.dispute@test.bd',
      role: 'buyer',
      balance: 1000,
    });

    // Create admin directly (public /register blocks admin role)
    const adminUser = await User.create({
      name: 'Admin User',
      email: 'admin@test.bd',
      password: 'AdminPassword123!',
      role: 'admin',
      isVerified: true,
    });
    const adminLoginRes = await request(app).post('/api/admin/login').send({
      email: 'admin@test.bd',
      password: 'AdminPassword123!',
    });
    const adminToken = adminLoginRes.body.token;

    const prod = await Product.create({
      title: 'Smart Watch',
      description: 'AMOLED fitness tracker watch',
      price: 800,
      category: 'electronics',
      stock: 2,
      seller: seller.userId,
    });

    const orderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${buyer.token}`)
      .send({
        items: [{ productId: prod._id, quantity: 1 }],
        shippingAddress: { address: 'Uttara', city: 'Dhaka', phone: '01911000000' },
      });
    const orderId = orderRes.body.data.order._id;

    // Move order to DELIVERED (simulating courier webhook)
    const orderDoc = await Order.findById(orderId);
    orderDoc.transitionEscrow('SHIPPED', { _id: seller.userId, role: 'seller' }, 'Shipped');
    orderDoc.transitionEscrow('DELIVERED', { _id: null, role: 'system' }, 'Delivered');
    orderDoc.escrowReleaseDate = new Date(Date.now() + 24 * 60 * 60 * 1000);
    await orderDoc.save();

    // Buyer opens dispute
    const disputeRes = await request(app)
      .post('/api/disputes')
      .set('Authorization', `Bearer ${buyer.token}`)
      .send({
        orderId,
        reason: 'Received wrong item in parcel',
        unboxingVideoUrl: 'https://res.cloudinary.com/demo/video/upload/sample.mp4',
      });
    expect(disputeRes.status).toBe(201);
    const disputeId = disputeRes.body.data._id;

    // Admin resolves in buyer favor
    const resolveRes = await request(app)
      .post(`/api/disputes/${disputeId}/resolve-buyer-favor`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ adminNotes: 'Video confirms wrong item', deliveryFeePenalty: 100 });
    expect(resolveRes.status).toBe(200);
    expect(resolveRes.body.data.dispute.status).toBe('Buyer_Won');
    expect(resolveRes.body.data.order.escrowStatus).toBe('RETURNED');

    const refreshedBuyer = await User.findById(buyer.userId);
    expect(refreshedBuyer.wallet.balance).toBe(1000);
    expect(refreshedBuyer.wallet.escrowBalance).toBe(0);

    const refreshedSeller = await User.findById(seller.userId);
    expect(refreshedSeller.wallet.balance).toBe(100); // 200 - 100 penalty
  });

  test('chat anti-fraud filter blocks phone numbers & bKash keywords while allowing safe messages', async () => {
    const seller = await registerAndLogin({
      name: 'Seller Chat',
      email: 'seller.chat@test.bd',
      role: 'seller',
    });
    const buyer = await registerAndLogin({
      name: 'Buyer Chat',
      email: 'buyer.chat@test.bd',
      role: 'buyer',
      balance: 1000,
    });

    const prod = await Product.create({
      title: 'Laptop Stand',
      description: 'Adjustable aluminum laptop stand',
      price: 500,
      category: 'electronics',
      stock: 5,
      seller: seller.userId,
    });

    const orderRes = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${buyer.token}`)
      .send({
        items: [{ productId: prod._id, quantity: 1 }],
        shippingAddress: { address: 'Mirpur', city: 'Dhaka', phone: '01611000000' },
      });
    const orderId = orderRes.body.data.order._id;

    const blockedPhone = await request(app)
      .post('/api/chat')
      .set('Authorization', `Bearer ${buyer.token}`)
      .send({ orderId, text: 'Call me at 01712345678' });
    expect(blockedPhone.status).toBe(400);

    const blockedBkash = await request(app)
      .post('/api/chat')
      .set('Authorization', `Bearer ${seller.token}`)
      .send({ orderId, text: 'Send money to my bKash personal number' });
    expect(blockedBkash.status).toBe(400);

    const safeMsg = await request(app)
      .post('/api/chat')
      .set('Authorization', `Bearer ${buyer.token}`)
      .send({ orderId, text: 'Please pack it with bubble wrap.' });
    expect(safeMsg.status).toBe(201);
  });

  test('idempotencyGuard replays cached response on duplicate idempotency-key without re-executing', async () => {
    const PaymentService = require('../services/payment.service');
    const initiateSpy = jest
      .spyOn(PaymentService, 'initiateGatewaySession')
      .mockResolvedValue({ GatewayPageURL: 'https://sandbox.sslcommerz.com/pay/123', tran_id: 'TTBD_TEST_1' });

    const buyer = await registerAndLogin({
      name: 'Buyer Idem',
      email: 'buyer.idem@test.bd',
      role: 'buyer',
    });

    const idemKey = 'idem-test-key-001';
    const first = await request(app)
      .post('/api/payment/initiate')
      .set('Authorization', `Bearer ${buyer.token}`)
      .set('idempotency-key', idemKey)
      .send({ orderId: '507f1f77bcf86cd799439011' });

    expect(first.status).toBe(200);
    expect(first.body.data.tran_id).toBe('TTBD_TEST_1');

    // Give fire-and-forget cache write a tick to persist
    await new Promise((r) => setTimeout(r, 100));

    const second = await request(app)
      .post('/api/payment/initiate')
      .set('Authorization', `Bearer ${buyer.token}`)
      .set('idempotency-key', idemKey)
      .send({ orderId: '507f1f77bcf86cd799439011' });

    expect(second.status).toBe(200);
    expect(second.body.data.tran_id).toBe('TTBD_TEST_1');
    expect(initiateSpy).toHaveBeenCalledTimes(1);
  });

  test('POST /api/payment/success verifies val_id and settles pending SSLCommerz order into LOCKED escrow', async () => {
    const PaymentService = require('../services/payment.service');
    const env = require('../config/env');

    const seller = await registerAndLogin({
      name: 'Gateway Seller',
      email: 'gw.seller@test.bd',
      role: 'seller',
    });
    const buyer = await registerAndLogin({
      name: 'Gateway Buyer',
      email: 'gw.buyer@test.bd',
      role: 'buyer',
    });
    const prod = await Product.create({
      title: 'Mechanical Mouse',
      description: 'Wireless ergonomic gaming mouse',
      price: 1500,
      category: 'electronics',
      stock: 4,
      seller: seller.userId,
    });

    const pendingOrder = await Order.create({
      buyer: buyer.userId,
      seller: seller.userId,
      items: [{ product: prod._id, title: prod.title, price: 1500, quantity: 1 }],
      totalAmount: 1500,
      platformFee: 37.5,
      sellerReceives: 1462.5,
      paymentMethod: 'sslcommerz',
      paymentStatus: 'PENDING',
      escrowStatus: 'PENDING_PAYMENT',
      sslcommerz: { tran_id: 'TTBD_GATEWAY_OK_1' },
    });

    jest.spyOn(PaymentService, 'verifyPaymentWithSSLCommerz').mockResolvedValueOnce({
      status: 'VALID',
      tran_id: 'TTBD_GATEWAY_OK_1',
      amount: '1500.00',
      currency_type: 'BDT',
      store_id: env.SSLC.STORE_ID,
    });

    const res = await request(app)
      .post('/api/payment/success')
      .send({
        value_a: pendingOrder._id.toString(),
        tran_id: 'TTBD_GATEWAY_OK_1',
        val_id: 'VAL_GW_OK_1',
      });

    expect(res.status).toBe(302);
    expect(res.headers.location).toContain(`/orders/${pendingOrder._id}?payment=success`);

    const settled = await Order.findById(pendingOrder._id);
    expect(settled.paymentStatus).toBe('ESCROWED');
    expect(settled.escrowStatus).toBe('LOCKED');
    expect(settled.sslcommerz.val_id).toBe('VAL_GW_OK_1');
  });

  test('POST /api/wallet/deposit returns clear config error when SSLCommerz gateway rejects init without credentials', async () => {
    const SSLCommerzPayment = require('sslcommerz-lts');
    const env = require('../config/env');
    const prevStoreId = env.SSLC.STORE_ID;
    const prevStorePasswd = env.SSLC.STORE_PASSWD;

    const buyer = await registerAndLogin({
      name: 'Wallet Tester',
      email: 'wallet.tester@test.bd',
      role: 'buyer',
    });

    jest.spyOn(SSLCommerzPayment.prototype, 'init').mockResolvedValueOnce({
      status: 'FAILED',
      failedreason: 'Invalid Store ID or Password',
    });

    env.SSLC.STORE_ID = '';
    env.SSLC.STORE_PASSWD = '';
    try {
      const res = await request(app)
        .post('/api/wallet/deposit')
        .set('Authorization', `Bearer ${buyer.token}`)
        .send({ amount: 500 });

      expect(res.status).toBe(500);
      expect(res.body.message).toMatch(/not configured on the server/i);
    } finally {
      env.SSLC.STORE_ID = prevStoreId;
      env.SSLC.STORE_PASSWD = prevStorePasswd;
    }
  });
});
