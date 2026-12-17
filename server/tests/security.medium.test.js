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
const app = require('../server');
const User = require('../models/User.model');
const Product = require('../models/Product.model');
const Order = require('../models/Order.model');
const Dispute = require('../models/Dispute.model');
const PaymentService = require('../services/payment.service');
const { connectTestDB, clearTestDB, disconnectTestDB } = require('./db.setup');

beforeAll(async () => {
  await connectTestDB();
});

afterEach(async () => {
  jest.restoreAllMocks();
  delete process.env.CRON_SECRET;
  await clearTestDB();
});

afterAll(async () => {
  await disconnectTestDB();
});

const createVerifiedAndLogin = async ({ name, email, role = 'buyer', balance = 0 }) => {
  const user = await User.create({
    name,
    email,
    password: 'Password123!',
    role,
    isVerified: true,
    wallet: { balance, escrowBalance: 0 },
  });
  const endpoint = role === 'admin' ? '/api/admin/login' : '/api/auth/login';
  const res = await request(app).post(endpoint).send({ email, password: 'Password123!' });
  return { user, token: res.body.token };
};

describe('Medium Severity Security Regression Suite (Phase 3)', () => {
  test('Fix #9: upload endpoint rejects disallowed MIME types before Cloudinary', async () => {
    const { token } = await createVerifiedAndLogin({
      name: 'Upload Buyer',
      email: 'upload.buyer@test.bd',
      role: 'buyer',
    });

    const svgRes = await request(app)
      .post('/api/upload')
      .set('Authorization', `Bearer ${token}`)
      .attach('image', Buffer.from('<svg onload="alert(1)"/>'), {
        filename: 'xss.svg',
        contentType: 'image/svg+xml',
      });
    expect(svgRes.status).toBe(400);
  });

  test('Fix #10: ReDoS search safely escaped, invalid ObjectIds return 400, public includeInactive blocked, and zero dispute penalty succeeds', async () => {
    const { token: adminToken } = await createVerifiedAndLogin({
      name: 'Med Admin',
      email: 'med.admin@test.bd',
      role: 'admin',
    });
    const { user: seller } = await createVerifiedAndLogin({
      name: 'Med Seller',
      email: 'med.seller@test.bd',
      role: 'seller',
    });
    const { user: buyer } = await createVerifiedAndLogin({
      name: 'Med Buyer',
      email: 'med.buyer@test.bd',
      role: 'buyer',
      balance: 2000,
    });

    const redosRes = await request(app)
      .get('/api/admin/users?search=(a+)+$')
      .set('Authorization', `Bearer ${adminToken}`);
    expect(redosRes.status).toBe(200);

    const badReviewId = await request(app).get('/api/reviews/product/not-an-id');
    expect(badReviewId.status).toBe(400);

    const badQaId = await request(app).get('/api/qa/product/not-an-id');
    expect(badQaId.status).toBe(400);

    const inactiveProd = await Product.create({
      title: 'Hidden Draft Item',
      description: 'Should not appear on public product search',
      price: 500,
      category: 'electronics',
      stock: 0,
      isActive: false,
      seller: seller._id,
    });

    const publicInactiveRes = await request(app).get('/api/products?includeInactive=true');
    expect(publicInactiveRes.status).toBe(200);
    expect(publicInactiveRes.body.data.products.some((p) => p._id === inactiveProd._id.toString())).toBe(
      false
    );

    // Zero penalty dispute resolution & negative penalty rejection
    const activeProd = await Product.create({
      title: 'Dispute Item',
      description: 'Delivered item for dispute validation',
      price: 600,
      category: 'electronics',
      stock: 2,
      seller: seller._id,
    });
    const order = await Order.create({
      buyer: buyer._id,
      seller: seller._id,
      items: [{ product: activeProd._id, title: activeProd.title, price: 600, quantity: 1 }],
      totalAmount: 600,
      escrowStatus: 'ON_HOLD',
    });
    // Lock funds on buyer to match ON_HOLD escrow invariant
    await User.findByIdAndUpdate(buyer._id, {
      'wallet.balance': 1400,
      'wallet.escrowBalance': 600,
    });

    const dispute = await Dispute.create({
      order: order._id,
      buyer: buyer._id,
      seller: seller._id,
      reason: 'Missing cable',
      unboxingVideoUrl: 'https://res.cloudinary.com/demo/video/upload/sample.mp4',
    });

    const negPenalty = await request(app)
      .post(`/api/disputes/${dispute._id}/resolve-buyer-favor`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ adminNotes: 'Invalid negative', deliveryFeePenalty: -100 });
    expect(negPenalty.status).toBe(400);

    const zeroPenalty = await request(app)
      .post(`/api/disputes/${dispute._id}/resolve-buyer-favor`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ adminNotes: 'Zero penalty refund', deliveryFeePenalty: 0 });
    expect(zeroPenalty.status).toBe(200);
    expect(zeroPenalty.body.data.dispute.status).toBe('Buyer_Won');
  });

  test('Fix #11: header idempotency keys are isolated per user', async () => {
    const { token: buyerAToken } = await createVerifiedAndLogin({
      name: 'Buyer A',
      email: 'buyera.idem@test.bd',
      role: 'buyer',
    });
    const { token: buyerBToken } = await createVerifiedAndLogin({
      name: 'Buyer B',
      email: 'buyerb.idem@test.bd',
      role: 'buyer',
    });

    const spy = jest
      .spyOn(PaymentService, 'initiateGatewaySession')
      .mockResolvedValueOnce({ GatewayPageURL: 'https://sandbox.sslcommerz.com/pay/A', tran_id: 'TXN_A' })
      .mockResolvedValueOnce({ GatewayPageURL: 'https://sandbox.sslcommerz.com/pay/B', tran_id: 'TXN_B' });

    const resA = await request(app)
      .post('/api/payment/initiate')
      .set('Authorization', `Bearer ${buyerAToken}`)
      .set('idempotency-key', 'common-client-key')
      .send({ orderId: '507f1f77bcf86cd799439011' });
    expect(resA.status).toBe(200);
    expect(resA.body.data.tran_id).toBe('TXN_A');

    await new Promise((r) => setTimeout(r, 80));

    // User B with identical header key must NOT receive User A's cached session
    const resB = await request(app)
      .post('/api/payment/initiate')
      .set('Authorization', `Bearer ${buyerBToken}`)
      .set('idempotency-key', 'common-client-key')
      .send({ orderId: '507f1f77bcf86cd799439012' });
    expect(resB.status).toBe(200);
    expect(resB.body.data.tran_id).toBe('TXN_B');
    expect(spy).toHaveBeenCalledTimes(2);
  });

  test('Fix #12: cron auto-release requires CRON_SECRET, confirmDelivery settles DELIVERED orders, and releaseOrder closes Disputes', async () => {
    const { token: adminToken } = await createVerifiedAndLogin({
      name: 'Escrow Admin',
      email: 'escrow.admin@test.bd',
      role: 'admin',
    });
    const { user: seller } = await createVerifiedAndLogin({
      name: 'Escrow Seller',
      email: 'escrow.seller@test.bd',
      role: 'seller',
    });
    const { user: buyer, token: buyerToken } = await createVerifiedAndLogin({
      name: 'Escrow Buyer',
      email: 'escrow.buyer@test.bd',
      role: 'buyer',
      balance: 2000,
    });

    const prod = await Product.create({
      title: 'Escrow Widget',
      description: 'Precision hardware widget for testing',
      price: 500,
      category: 'electronics',
      stock: 5,
      seller: seller._id,
    });

    // Cron unconfigured -> 503
    const unconfiguredCron = await request(app).get('/api/v1/shipping/cron/auto-release');
    expect(unconfiguredCron.status).toBe(503);

    process.env.CRON_SECRET = 'cron_super_secret_token_321';
    const badCron = await request(app)
      .get('/api/v1/shipping/cron/auto-release')
      .set('Authorization', 'Bearer wrong');
    expect(badCron.status).toBe(401);

    // Order 1: already DELIVERED and expired -> released by authenticated cron
    const expiredOrder = await Order.create({
      buyer: buyer._id,
      seller: seller._id,
      items: [{ product: prod._id, title: prod.title, price: 500, quantity: 1 }],
      totalAmount: 500,
      escrowStatus: 'DELIVERED',
      escrowReleaseDate: new Date(Date.now() - 60_000),
    });

    // Order 2: already DELIVERED -> buyer confirms early via confirm-delivery
    const earlyOrder = await Order.create({
      buyer: buyer._id,
      seller: seller._id,
      items: [{ product: prod._id, title: prod.title, price: 500, quantity: 1 }],
      totalAmount: 500,
      escrowStatus: 'DELIVERED',
      escrowReleaseDate: new Date(Date.now() + 3600_000),
    });

    // Order 3: ON_HOLD with Pending Dispute -> admin releaseOrder resolves Dispute
    const heldOrder = await Order.create({
      buyer: buyer._id,
      seller: seller._id,
      items: [{ product: prod._id, title: prod.title, price: 500, quantity: 1 }],
      totalAmount: 500,
      escrowStatus: 'ON_HOLD',
    });
    const pendingDispute = await Dispute.create({
      order: heldOrder._id,
      buyer: buyer._id,
      seller: seller._id,
      reason: 'Check seal',
      unboxingVideoUrl: 'https://res.cloudinary.com/demo/video/upload/sample.mp4',
    });

    await User.findByIdAndUpdate(buyer._id, {
      'wallet.balance': 500,
      'wallet.escrowBalance': 1500,
    });

    const cronOk = await request(app)
      .get('/api/v1/shipping/cron/auto-release')
      .set('Authorization', 'Bearer cron_super_secret_token_321');
    expect(cronOk.status).toBe(200);
    expect(cronOk.body.data.released).toBe(1);
    expect((await Order.findById(expiredOrder._id)).escrowStatus).toBe('RELEASED');

    const earlyConfirm = await request(app)
      .patch(`/api/orders/${earlyOrder._id}/confirm-delivery`)
      .set('Authorization', `Bearer ${buyerToken}`);
    expect(earlyConfirm.status).toBe(200);
    expect(earlyConfirm.body.data.order.escrowStatus).toBe('RELEASED');

    const adminRelease = await request(app)
      .patch(`/api/admin/orders/${heldOrder._id}/release`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ note: 'Package intact' });
    expect(adminRelease.status).toBe(200);
    expect((await Dispute.findById(pendingDispute._id)).status).toBe('Seller_Won');
    expect((await User.findById(seller._id)).sellerProfile.totalSales).toBe(3);
  });

  test('Defense-in-depth: sort prototype keys, query object type-confusion, duplicate items, non-integer rating, and simulateStatus whitelist', async () => {
    const { token: adminToken } = await createVerifiedAndLogin({
      name: 'Edge Admin',
      email: 'edge.admin@test.bd',
      role: 'admin',
    });
    const { user: seller } = await createVerifiedAndLogin({
      name: 'Edge Seller',
      email: 'edge.seller@test.bd',
      role: 'seller',
    });
    const { token: buyerToken } = await createVerifiedAndLogin({
      name: 'Edge Buyer',
      email: 'edge.buyer@test.bd',
      role: 'buyer',
      balance: 2000,
    });

    const prod = await Product.create({
      title: 'Edge Test Product',
      description: 'Hardware test fixture item for validation',
      price: 500,
      category: 'electronics',
      stock: 5,
      seller: seller._id,
    });

    // Prototype keys in sort query must not 500
    expect((await request(app).get('/api/products?sort=toString')).status).toBe(200);
    expect(
      (
        await request(app)
          .get('/api/admin/users?sort=constructor')
          .set('Authorization', `Bearer ${adminToken}`)
      ).status
    ).toBe(200);
    expect((await request(app).get(`/api/reviews/product/${prod._id}?sort=valueOf`)).status).toBe(
      200
    );

    // Object query params must not throw TypeError 500
    expect(
      (
        await request(app)
          .get('/api/wallet/transactions?type[a]=DEPOSIT')
          .set('Authorization', `Bearer ${buyerToken}`)
      ).status
    ).toBe(200);
    expect(
      (
        await request(app)
          .get('/api/orders?status[a]=LOCKED')
          .set('Authorization', `Bearer ${buyerToken}`)
      ).status
    ).toBe(200);

    // Duplicate productId & fractional rating rejected cleanly with 400
    const dupOrder = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        items: [
          { productId: prod._id.toString(), quantity: 1 },
          { productId: prod._id.toString(), quantity: 1 },
        ],
        shippingAddress: { address: 'Dhanmondi 27', city: 'Dhaka', phone: '01711111111' },
      });
    expect(dupOrder.status).toBe(400);

    const fracReview = await request(app)
      .post('/api/reviews')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({ orderId: prod._id.toString(), rating: 4.5, comment: 'This rating is fractional.' });
    expect(fracReview.status).toBe(400);

    // Valid order -> admin simulateStatus rejects unmapped status
    const validOrder = await request(app)
      .post('/api/orders')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        items: [{ productId: prod._id.toString(), quantity: 1 }],
        shippingAddress: { address: 'Dhanmondi 27', city: 'Dhaka', phone: '01711111111' },
      });
    expect(validOrder.status).toBe(201);

    const bogusSim = await request(app)
      .post(`/api/admin/orders/${validOrder.body.data.order._id}/simulate-status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: 'HackedStatus' });
    expect(bogusSim.status).toBe(400);
  });

  test('Phase 5: banned products resist restock/edit, unpaid orders are capped & expired by cron, and health hides NODE_ENV', async () => {
    const health = await request(app).get('/api/health');
    expect(health.status).toBe(200);
    expect(health.body.env).toBeUndefined();

    const { user: seller, token: sellerToken } = await createVerifiedAndLogin({
      name: 'Ban Seller',
      email: 'ban.seller@test.bd',
      role: 'seller',
    });
    const { token: buyerToken } = await createVerifiedAndLogin({
      name: 'Spam Buyer',
      email: 'spam.buyer@test.bd',
      role: 'buyer',
    });

    const bannedProd = await Product.create({
      title: 'Banned Widget',
      description: 'Violates marketplace guidelines',
      price: 300,
      category: 'electronics',
      stock: 0,
      isActive: false,
      isBanned: true,
      seller: seller._id,
    });

    const restockBlocked = await request(app)
      .patch(`/api/products/${bannedProd._id}/restock`)
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({ quantity: 5 });
    expect(restockBlocked.status).toBe(403);

    const editBlocked = await request(app)
      .put(`/api/products/${bannedProd._id}`)
      .set('Authorization', `Bearer ${sellerToken}`)
      .send({ isActive: true, stock: 5 });
    expect(editBlocked.status).toBe(403);

    const activeProd = await Product.create({
      title: 'Limited Stock Item',
      description: 'Testing unpaid order stock reservation cap and cleanup',
      price: 400,
      category: 'electronics',
      stock: 10,
      seller: seller._id,
    });

    let firstOrderId = '';
    for (let i = 0; i < 5; i += 1) {
      const res = await request(app)
        .post('/api/orders/create-for-payment')
        .set('Authorization', `Bearer ${buyerToken}`)
        .send({
          items: [{ productId: activeProd._id.toString(), quantity: 1 }],
          shippingAddress: { address: 'Gulshan 2', city: 'Dhaka', phone: '01722222222' },
        });
      expect(res.status).toBe(201);
      if (i === 0) firstOrderId = res.body.data.order._id;
    }

    // 6th unpaid pending order must be blocked
    const sixth = await request(app)
      .post('/api/orders/create-for-payment')
      .set('Authorization', `Bearer ${buyerToken}`)
      .send({
        items: [{ productId: activeProd._id.toString(), quantity: 1 }],
        shippingAddress: { address: 'Gulshan 2', city: 'Dhaka', phone: '01722222222' },
      });
    expect(sixth.status).toBe(400);

    // Backdate first unpaid order past 1 hour and trigger cron -> stock restored
    await Order.collection.updateOne(
      { _id: new (require('mongoose').Types.ObjectId)(firstOrderId) },
      { $set: { createdAt: new Date(Date.now() - 2 * 3600_000) } }
    );
    process.env.CRON_SECRET = 'phase5_cron_secret';
    const cronRes = await request(app)
      .get('/api/v1/shipping/cron/auto-release')
      .set('Authorization', 'Bearer phase5_cron_secret');
    expect(cronRes.status).toBe(200);
    expect(cronRes.body.data.expiredUnpaid).toBe(1);
    expect((await Order.findById(firstOrderId)).escrowStatus).toBe('EXPIRED');
    expect((await Product.findById(activeProd._id)).stock).toBe(6);
  });
});
