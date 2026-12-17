jest.mock('../utils/sendEmail', () => {
  const actual = jest.requireActual('../utils/sendEmail');
  return {
    ...actual,
    sendVerificationEmail: jest.fn(async () => true),
    sendOrderDeliveredEmail: jest.fn(async () => true),
  };
});

const request = require('supertest');
const SSLCommerzPayment = require('sslcommerz-lts');
const app = require('../server');
const User = require('../models/User.model');
const Product = require('../models/Product.model');
const Order = require('../models/Order.model');
const WalletDeposit = require('../models/WalletDeposit.model');
const OrderService = require('../services/order.service');
const emailUtil = require('../utils/sendEmail');
const { connectTestDB, clearTestDB, disconnectTestDB } = require('./db.setup');

beforeAll(async () => {
  await connectTestDB();
});

afterEach(async () => {
  jest.restoreAllMocks();
  delete process.env.PATHAO_WEBHOOK_SECRET;
  delete process.env.PATHAO_WEBHOOK_INTEGRATION_SECRET;
  await clearTestDB();
});

afterAll(async () => {
  await disconnectTestDB();
});

describe('Critical Security Regression Suite (Phase 1)', () => {
  test('Fix #1: verify-email refuses already-verified accounts (no auth bypass for users or admins)', async () => {
    await User.create({
      name: 'Verified Admin',
      email: 'verified.admin@test.bd',
      password: 'Password123!',
      role: 'admin',
      isVerified: true,
    });

    const bypassRes = await request(app).post('/api/auth/verify-email').send({
      email: 'verified.admin@test.bd',
      otp: '000000',
    });

    expect(bypassRes.status).toBe(400);
    expect(bypassRes.body.token).toBeUndefined();
    expect(bypassRes.headers['set-cookie']).toBeUndefined();

    // Non-string payload should cleanly return 400 rather than throwing a 500 TypeError
    const badTypeRes = await request(app).post('/api/auth/verify-email').send({
      email: { $ne: '' },
      otp: '123456',
    });
    expect(badTypeRes.status).toBe(400);
  });

  test('Fix #1: unverified user can still verify using legitimate OTP and receive token', async () => {
    let capturedOtp = '';
    emailUtil.sendVerificationEmail.mockImplementationOnce(async (_to, otp) => {
      capturedOtp = otp;
      return true;
    });

    const regRes = await request(app).post('/api/auth/register').send({
      name: 'Otp Buyer',
      email: 'otp.buyer@test.bd',
      password: 'Password123!',
      role: 'buyer',
    });
    expect(regRes.status).toBe(201);
    expect(capturedOtp).toMatch(/^\d{6}$/);

    const verifyRes = await request(app).post('/api/auth/verify-email').send({
      email: 'otp.buyer@test.bd',
      otp: capturedOtp,
    });
    expect(verifyRes.status).toBe(200);
    expect(verifyRes.body.token).toBeTruthy();

    // Second verify attempt after verification must be rejected
    const secondRes = await request(app).post('/api/auth/verify-email').send({
      email: 'otp.buyer@test.bd',
      otp: capturedOtp,
    });
    expect(secondRes.status).toBe(400);
    expect(secondRes.body.token).toBeUndefined();
  });

  test('Fix #2: wallet deposit ignores tampered value_a/value_b, validates gateway amount/currency, and prevents replay', async () => {
    const victim = await User.create({
      name: 'Victim User',
      email: 'victim.wallet@test.bd',
      password: 'Password123!',
      role: 'buyer',
      isVerified: true,
      wallet: { balance: 100, escrowBalance: 0 },
    });

    const attacker = await User.create({
      name: 'Attacker User',
      email: 'attacker.wallet@test.bd',
      password: 'Password123!',
      role: 'buyer',
      isVerified: true,
      wallet: { balance: 50, escrowBalance: 0 },
    });

    const loginRes = await request(app).post('/api/auth/login').send({
      email: 'attacker.wallet@test.bd',
      password: 'Password123!',
    });
    const token = loginRes.body.token;

    // Untrusted external callbackBaseUrl must be rejected
    const badCbRes = await request(app)
      .post('/api/wallet/deposit')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 500, callbackBaseUrl: 'https://evil.example' });
    expect(badCbRes.status).toBe(400);

    jest.spyOn(SSLCommerzPayment.prototype, 'init').mockResolvedValue({
      GatewayPageURL: 'https://sandbox.sslcommerz.com/pay/mock-wallet',
    });

    const initRes = await request(app)
      .post('/api/wallet/deposit')
      .set('Authorization', `Bearer ${token}`)
      .send({ amount: 500 });
    expect(initRes.status).toBe(200);
    const tranId = initRes.body.data.tran_id;
    expect(tranId).toBeTruthy();

    // Gateway returns amount mismatch first -> must fail without crediting
    const querySpy = jest
      .spyOn(SSLCommerzPayment.prototype, 'transactionQueryByTransactionId')
      .mockResolvedValueOnce({
        element: [{ status: 'VALID', tran_id: tranId, amount: '10.00', currency_type: 'BDT' }],
      });

    const mismatchRes = await request(app)
      .post('/api/wallet/deposit/success')
      .send({ tran_id: tranId, value_a: victim._id.toString(), value_b: '999999' });
    expect(mismatchRes.status).toBe(302);
    expect(mismatchRes.headers.location).toContain('payment=failed');

    // Gateway returns valid 500 BDT -> credits ONLY 500 to attacker (ignores tampered value_a/value_b)
    querySpy.mockResolvedValueOnce({
      element: [{ status: 'VALID', tran_id: tranId, val_id: 'VAL_500', amount: '500.00', currency_type: 'BDT' }],
    });

    const okRes = await request(app)
      .post('/api/wallet/deposit/success')
      .send({ tran_id: tranId, val_id: 'VAL_500', value_a: victim._id.toString(), value_b: '999999' });
    expect(okRes.status).toBe(302);
    expect(okRes.headers.location).toContain('payment=success');

    const updatedVictim = await User.findById(victim._id);
    const updatedAttacker = await User.findById(attacker._id);
    expect(updatedVictim.wallet.balance).toBe(100);
    expect(updatedAttacker.wallet.balance).toBe(550);

    const depositDoc = await WalletDeposit.findOne({ tran_id: tranId });
    expect(depositDoc.status).toBe('COMPLETED');

    // Replaying IPN or success must be idempotent (no double credit)
    const replayIpn = await request(app)
      .post('/api/wallet/deposit/ipn')
      .send({ tran_id: tranId, val_id: 'VAL_500' });
    expect(replayIpn.status).toBe(200);
    expect((await User.findById(attacker._id)).wallet.balance).toBe(550);
  });

  test('Fix #3: Pathao webhook fails closed when unconfigured and never discloses PATHAO_WEBHOOK_SECRET on handshake', async () => {
    const seller = await User.create({
      name: 'Webhook Seller',
      email: 'seller.hook@test.bd',
      password: 'Password123!',
      role: 'seller',
      isVerified: true,
    });
    const buyer = await User.create({
      name: 'Webhook Buyer',
      email: 'buyer.hook@test.bd',
      password: 'Password123!',
      role: 'buyer',
      isVerified: true,
    });
    const prod = await Product.create({
      title: 'Mechanical Switch Pack',
      description: 'Pre-lubed tactile keyboard switches 70pcs',
      price: 1200,
      category: 'electronics',
      stock: 5,
      seller: seller._id,
    });
    const order = await Order.create({
      buyer: buyer._id,
      seller: seller._id,
      items: [{ product: prod._id, title: prod.title, price: 1200, quantity: 1 }],
      totalAmount: 1200,
      escrowStatus: 'SHIPPED',
      trackingNumber: 'MOCK-TEST-9001',
    });

    // Unconfigured secret -> fail closed
    const unconfiguredRes = await request(app)
      .post('/api/v1/shipping/pathao-webhook')
      .send({ consignment_id: 'MOCK-TEST-9001', status: 'Delivered' });
    expect(unconfiguredRes.status).toBe(503);

    // Configured secret -> unauthenticated handshake MUST NOT leak PATHAO_WEBHOOK_SECRET
    process.env.PATHAO_WEBHOOK_SECRET = 'top_secret_signing_key_999';
    const handshakeLeakRes = await request(app)
      .post('/api/v1/shipping/pathao-webhook')
      .send({ event: 'webhook_integration' });
    expect(handshakeLeakRes.status).toBe(401);
    expect(handshakeLeakRes.headers['x-pathao-merchant-webhook-integration-secret']).toBeUndefined();

    // Distinct integration secret allowed for handshake without leaking signing secret
    process.env.PATHAO_WEBHOOK_INTEGRATION_SECRET = 'distinct_panel_handshake_token';
    const separateHandshakeRes = await request(app)
      .post('/api/v1/shipping/pathao-webhook')
      .send({ event: 'webhook_integration' });
    expect(separateHandshakeRes.status).toBe(202);
    expect(separateHandshakeRes.headers['x-pathao-merchant-webhook-integration-secret']).toBe(
      'distinct_panel_handshake_token'
    );

    // Using integration secret on parcel events must still fail 401
    const wrongSecretRes = await request(app)
      .post('/api/v1/shipping/pathao-webhook')
      .set('x-pathao-signature', 'distinct_panel_handshake_token')
      .send({ consignment_id: 'MOCK-TEST-9001', status: 'Delivered' });
    expect(wrongSecretRes.status).toBe(401);
    expect((await Order.findById(order._id)).escrowStatus).toBe('SHIPPED');

    // Valid signature transitions SHIPPED -> DELIVERED
    jest.spyOn(OrderService, 'notifyOrderDelivered').mockImplementation(() => {});
    const validRes = await request(app)
      .post('/api/v1/shipping/pathao-webhook')
      .set('x-pathao-signature', 'top_secret_signing_key_999')
      .send({ consignment_id: 'MOCK-TEST-9001', status: 'Delivered' });
    expect(validRes.status).toBe(200);
    expect((await Order.findById(order._id)).escrowStatus).toBe('DELIVERED');
  });
});
