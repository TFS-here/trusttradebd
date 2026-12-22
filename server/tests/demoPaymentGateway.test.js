jest.mock('../utils/sendEmail', () => {
  const actual = jest.requireActual('../utils/sendEmail');
  return {
    ...actual,
    sendVerificationEmail: jest.fn(async () => true),
    sendOrderConfirmationEmail: jest.fn(async () => true),
  };
});

const request = require('supertest');
const SSLCommerzPayment = require('sslcommerz-lts');
const app = require('../server');
const env = require('../config/env');
const User = require('../models/User.model');
const Product = require('../models/Product.model');
const Order = require('../models/Order.model');
const WalletDeposit = require('../models/WalletDeposit.model');
const Transaction = require('../models/Transaction.model');
const { resetDemoGatewayCache } = require('../utils/demoPaymentGateway');
const { runWithTransactionRetry } = require('../utils/runWithTransactionRetry');
const { connectTestDB, clearTestDB, disconnectTestDB } = require('./db.setup');

let prevSslcConfig;

beforeAll(async () => {
  await connectTestDB();
});

beforeEach(() => {
  prevSslcConfig = { ...env.SSLC };
  env.SSLC.STORE_ID = 'testbox';
  env.SSLC.STORE_PASSWD = 'qwerty';
  env.SSLC.IS_SANDBOX = true;
  env.SSLC.DEMO_FALLBACK = true;
  env.SSLC.DEMO_MODE = false;
  resetDemoGatewayCache();
});

afterEach(async () => {
  Object.assign(env.SSLC, prevSslcConfig);
  resetDemoGatewayCache();
  jest.restoreAllMocks();
  await clearTestDB();
});

afterAll(async () => {
  await disconnectTestDB();
});

const createVerifiedUser = async ({ name, email, role = 'buyer', balance = 0 }) => {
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
  return { userId: user._id.toString(), token: loginRes.body.token };
};

describe('Sandbox Demo Payment Gateway Fallback (Recruiter Demo)', () => {
  test('Wallet deposit falls back to CSP-safe demo checkout on ETIMEDOUT and settles atomically once', async () => {
    const buyer = await createVerifiedUser({
      name: 'Demo Buyer',
      email: 'demo.buyer@test.bd',
      balance: 100,
    });

    const timeoutErr = Object.assign(
      new Error('request to https://sandbox.sslcommerz.com/gwprocess/v4/api.php failed, reason: connect ETIMEDOUT 103.26.139.87:443'),
      { code: 'ETIMEDOUT', type: 'system' }
    );
    jest.spyOn(SSLCommerzPayment.prototype, 'init').mockResolvedValueOnce(timeoutErr);

    const initRes = await request(app)
      .post('/api/wallet/deposit')
      .set('Authorization', `Bearer ${buyer.token}`)
      .send({ amount: 750 });

    expect(initRes.status).toBe(200);
    expect(initRes.body.data.demoMode).toBe(true);
    expect(initRes.body.data.GatewayPageURL).toContain('/api/payment/demo-checkout?token=');

    const gatewayUrl = new URL(initRes.body.data.GatewayPageURL);
    const demoToken = gatewayUrl.searchParams.get('token');
    expect(demoToken).toBeTruthy();

    // Subsequent init while unreachable cache is warm skips SSLCommerz timeout wait
    const cachedInitRes = await request(app)
      .post('/api/wallet/deposit')
      .set('Authorization', `Bearer ${buyer.token}`)
      .send({ amount: 200 });
    expect(cachedInitRes.status).toBe(200);
    expect(cachedInitRes.body.data.demoMode).toBe(true);

    // Render demo checkout HTML page (must have zero inline scripts for Helmet CSP)
    const pageRes = await request(app).get(`/api/payment/demo-checkout?token=${encodeURIComponent(demoToken)}`);
    expect(pageRes.status).toBe(200);
    expect(pageRes.headers['content-type']).toContain('text/html');
    expect(pageRes.text).toContain('Sandbox Demo Gateway');
    expect(pageRes.text).toContain(initRes.body.data.tran_id);
    expect(pageRes.text).not.toMatch(/<script/i);

    // Complete payment via simulated bKash choice
    const completeRes = await request(app)
      .post('/api/payment/demo-checkout/complete')
      .type('form')
      .send({ token: demoToken, action: 'success', method: 'bKash Sandbox' });

    expect(completeRes.status).toBe(302);
    expect(completeRes.headers.location).toContain('/wallet?payment=success');

    const updatedBuyer = await User.findById(buyer.userId);
    expect(updatedBuyer.wallet.balance).toBe(850);

    const depositDoc = await WalletDeposit.findOne({ tran_id: initRes.body.data.tran_id });
    expect(depositDoc.status).toBe('COMPLETED');

    // Replaying the same completion request must NOT double-credit
    const replayRes = await request(app)
      .post('/api/payment/demo-checkout/complete')
      .type('form')
      .send({ token: demoToken, action: 'success', method: 'bKash Sandbox' });
    expect(replayRes.status).toBe(302);
    expect((await User.findById(buyer.userId)).wallet.balance).toBe(850);
  });

  test('Demo checkout rejects tampered tokens and blocks execution when IS_SANDBOX is false', async () => {
    const buyer = await createVerifiedUser({
      name: 'Tamper Check',
      email: 'tamper.demo@test.bd',
      balance: 100,
    });

    env.SSLC.DEMO_MODE = true;
    const initRes = await request(app)
      .post('/api/wallet/deposit')
      .set('Authorization', `Bearer ${buyer.token}`)
      .send({ amount: 500 });

    const token = new URL(initRes.body.data.GatewayPageURL).searchParams.get('token');
    const tampered = `${token.slice(0, -4)}AAAA`;

    const badPage = await request(app).get(`/api/payment/demo-checkout?token=${encodeURIComponent(tampered)}`);
    expect(badPage.status).toBe(400);

    const badComplete = await request(app)
      .post('/api/payment/demo-checkout/complete')
      .type('form')
      .send({ token: tampered, action: 'success' });
    expect(badComplete.status).toBe(400);
    expect((await User.findById(buyer.userId)).wallet.balance).toBe(100);

    // Turning off sandbox mode disables demo gateway endpoints
    env.SSLC.IS_SANDBOX = false;
    const liveBlocked = await request(app).get(`/api/payment/demo-checkout?token=${encodeURIComponent(token)}`);
    expect(liveBlocked.status).toBe(403);
    const liveCompleteBlocked = await request(app)
      .post('/api/payment/demo-checkout/complete')
      .type('form')
      .send({ token, action: 'success' });
    expect(liveCompleteBlocked.status).toBe(403);
    expect((await User.findById(buyer.userId)).wallet.balance).toBe(100);
  });

  test('Order SSLCommerz demo checkout transitions order atomically to LOCKED escrow and supports failure/cancel', async () => {
    const seller = await createVerifiedUser({
      name: 'Demo Seller',
      email: 'demo.seller@test.bd',
      role: 'seller',
    });
    const buyer = await createVerifiedUser({
      name: 'Demo Order Buyer',
      email: 'demo.order.buyer@test.bd',
      role: 'buyer',
    });
    const product = await Product.create({
      title: 'Keychron K2 Keyboard',
      description: 'Wireless hot-swappable mechanical keyboard',
      price: 2500,
      category: 'electronics',
      stock: 3,
      seller: seller.userId,
    });

    const createOrderRes = await request(app)
      .post('/api/orders/create-for-payment')
      .set('Authorization', `Bearer ${buyer.token}`)
      .send({
        items: [{ productId: product._id.toString(), quantity: 1 }],
        shippingAddress: {
          fullName: 'Demo Order Buyer',
          address: 'Road 7, Dhanmondi',
          city: 'Dhaka',
          phone: '01711112222',
        },
      });
    expect(createOrderRes.status).toBe(201);
    const orderId = createOrderRes.body.data.order._id;

    env.SSLC.DEMO_MODE = true;
    const initRes = await request(app)
      .post('/api/payment/initiate')
      .set('Authorization', `Bearer ${buyer.token}`)
      .send({ orderId });

    expect(initRes.status).toBe(200);
    expect(initRes.body.data.demoMode).toBe(true);
    const token = new URL(initRes.body.data.GatewayPageURL).searchParams.get('token');

    // Simulate cancel first -> order stays PENDING and redirects with payment=cancelled
    const cancelRes = await request(app)
      .post('/api/payment/demo-checkout/complete')
      .type('form')
      .send({ token, action: 'cancel' });
    expect(cancelRes.status).toBe(302);
    expect(cancelRes.headers.location).toContain(`/orders/${orderId}?payment=cancelled`);
    expect((await Order.findById(orderId)).paymentStatus).toBe('PENDING');

    // Now authorize payment -> order moves atomically to ESCROWED + LOCKED
    const okRes = await request(app)
      .post('/api/payment/demo-checkout/complete')
      .type('form')
      .send({ token, action: 'success', method: 'Nagad Sandbox' });
    expect(okRes.status).toBe(302);
    expect(okRes.headers.location).toContain(`/orders/${orderId}?payment=success`);

    const settledOrder = await Order.findById(orderId);
    expect(settledOrder.paymentStatus).toBe('ESCROWED');
    expect(settledOrder.escrowStatus).toBe('LOCKED');

    const buyerAfter = await User.findById(buyer.userId);
    expect(buyerAfter.wallet.balance).toBe(0);
    expect(buyerAfter.wallet.escrowBalance).toBe(2500);

    const txCount = await Transaction.countDocuments({ order: orderId });
    expect(txCount).toBe(3);

    // Replay must not duplicate transactions or escrowBalance
    await request(app)
      .post('/api/payment/demo-checkout/complete')
      .type('form')
      .send({ token, action: 'success', method: 'Nagad Sandbox' });
    expect((await User.findById(buyer.userId)).wallet.escrowBalance).toBe(2500);
    expect(await Transaction.countDocuments({ order: orderId })).toBe(3);
  });

  test('Gateway callback POST endpoints allow external sandbox/WebView origins while regular APIs stay CORS-locked', async () => {
    const buyer = await createVerifiedUser({
      name: 'CORS Callback Buyer',
      email: 'cors.callback@test.bd',
      balance: 0,
    });

    // External origin on normal API route must still return 403
    const blockedApi = await request(app)
      .post('/api/wallet/deposit')
      .set('Origin', 'https://sandbox.sslcommerz.com')
      .set('Authorization', `Bearer ${buyer.token}`)
      .send({ amount: 500 });
    expect(blockedApi.status).toBe(403);
    expect(blockedApi.body.message).toBe('Origin not allowed by CORS.');

    // Public SSLCommerz form redirect callback must NOT fail CORS
    const sslcRedirect = await request(app)
      .post('/api/wallet/deposit/fail')
      .set('Origin', 'https://sandbox.sslcommerz.com')
      .type('form')
      .send({ tran_id: 'TTW_NONEXISTENT_1' });
    expect(sslcRedirect.status).toBe(302);
    expect(sslcRedirect.headers['access-control-allow-origin']).toBeUndefined();

    // Demo checkout form submit from WebView sending Origin: null must NOT fail CORS
    env.SSLC.DEMO_MODE = true;
    const initRes = await request(app)
      .post('/api/wallet/deposit')
      .set('Authorization', `Bearer ${buyer.token}`)
      .send({ amount: 300 });
    const token = new URL(initRes.body.data.GatewayPageURL).searchParams.get('token');

    const nullOriginComplete = await request(app)
      .post('/api/payment/demo-checkout/complete')
      .set('Origin', 'null')
      .type('form')
      .send({ token, action: 'success', method: 'bKash Sandbox' });
    expect(nullOriginComplete.status).toBe(302);
    expect(nullOriginComplete.headers.location).toContain('/wallet?payment=success');
    expect((await User.findById(buyer.userId)).wallet.balance).toBe(300);
  });

  test('Wallet deposit/success falls back to validationserverAPI val_id check and Vercel sandbox defaults DEMO_MODE', async () => {
    const PaymentService = require('../services/payment.service');

    const buyer = await createVerifiedUser({
      name: 'ValId Fallback Buyer',
      email: 'valid.fallback@test.bd',
      balance: 25,
    });

    env.SSLC.DEMO_MODE = true;
    const initRes = await request(app)
      .post('/api/wallet/deposit')
      .set('Authorization', `Bearer ${buyer.token}`)
      .send({ amount: 400 });
    const tranId = initRes.body.data.tran_id;

    // Simulate broken tran_id query while val_id validation returns VALID
    jest
      .spyOn(SSLCommerzPayment.prototype, 'transactionQueryByTransactionId')
      .mockResolvedValueOnce({ status: 'FAILED' });
    jest
      .spyOn(PaymentService, 'verifyPaymentWithSSLCommerz')
      .mockResolvedValueOnce({
        status: 'VALID',
        tran_id: tranId,
        val_id: 'VAL_REAL_400',
        amount: '400.00',
        currency_type: 'BDT',
        store_id: 'testbox',
      });

    const successRes = await request(app)
      .post('/api/wallet/deposit/success')
      .set('Origin', 'https://sandbox.sslcommerz.com')
      .type('form')
      .send({ tran_id: tranId, val_id: 'VAL_REAL_400' });

    expect(successRes.status).toBe(302);
    expect(successRes.headers.location).toContain('/wallet?payment=success');
    expect((await User.findById(buyer.userId)).wallet.balance).toBe(425);

    // Verify env.js defaults DEMO_MODE=true on Vercel sandbox, and false when IS_SANDBOX is false
    const origVercel = process.env.VERCEL;
    const origNodeEnv = process.env.NODE_ENV;
    const origSandbox = process.env.SSLC_IS_SANDBOX;
    const origDemo = process.env.SSLC_DEMO_MODE;
    try {
      process.env.VERCEL = '1';
      process.env.NODE_ENV = 'production';
      process.env.SSLC_IS_SANDBOX = 'true';
      delete process.env.SSLC_DEMO_MODE;
      jest.isolateModules(() => {
        const vercelSandboxEnv = require('../config/env');
        expect(vercelSandboxEnv.SSLC.DEMO_MODE).toBe(true);
      });

      process.env.SSLC_IS_SANDBOX = 'false';
      jest.isolateModules(() => {
        const vercelLiveEnv = require('../config/env');
        expect(vercelLiveEnv.SSLC.DEMO_MODE).toBe(false);
        expect(vercelLiveEnv.SSLC.DEMO_FALLBACK).toBe(false);
      });
    } finally {
      if (origVercel === undefined) delete process.env.VERCEL;
      else process.env.VERCEL = origVercel;
      if (origNodeEnv === undefined) delete process.env.NODE_ENV;
      else process.env.NODE_ENV = origNodeEnv;
      if (origSandbox === undefined) delete process.env.SSLC_IS_SANDBOX;
      else process.env.SSLC_IS_SANDBOX = origSandbox;
      if (origDemo === undefined) delete process.env.SSLC_DEMO_MODE;
      else process.env.SSLC_DEMO_MODE = origDemo;
    }
  });

  test('runWithTransactionRetry retries transient 5ms IX lock errors cleanly and does not retry permanent errors', async () => {

    let lockAttempts = 0;
    const lockOk = await runWithTransactionRetry(
      async () => {
        lockAttempts += 1;
        if (lockAttempts < 3) {
          throw new Error("Unable to acquire IX lock on '{Collection : test.users}' within 5ms.");
        }
        return 'settled';
      },
      { maxAttempts: 4, baseDelayMs: 5 }
    );
    expect(lockOk).toBe('settled');
    expect(lockAttempts).toBe(3);

    let fatalAttempts = 0;
    await expect(
      runWithTransactionRetry(
        async () => {
          fatalAttempts += 1;
          throw new Error('Permanent business rule violation');
        },
        { maxAttempts: 4, baseDelayMs: 5 }
      )
    ).rejects.toThrow('Permanent business rule violation');
    expect(fatalAttempts).toBe(1);
  });
});
