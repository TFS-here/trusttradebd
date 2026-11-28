const mongoose = require('mongoose');
const Order = require('../models/Order.model');
const User = require('../models/User.model');
const Transaction = require('../models/Transaction.model');
const SystemSetting = require('../models/SystemSetting.model');
const { lockFunds, releaseFunds, refundFunds } = require('../utils/escrow');
const { connectTestDB, clearTestDB, disconnectTestDB } = require('./db.setup');

beforeAll(async () => {
  await connectTestDB();
});

afterEach(async () => {
  await clearTestDB();
});

afterAll(async () => {
  await disconnectTestDB();
});

describe('Order Escrow State Machine (Order.transitionEscrow)', () => {
  const makeOrder = (status = 'PENDING_PAYMENT') =>
    new Order({
      buyer: new mongoose.Types.ObjectId(),
      seller: new mongoose.Types.ObjectId(),
      items: [
        {
          product: new mongoose.Types.ObjectId(),
          title: 'Test Mechanical Keyboard',
          price: 2000,
          quantity: 1,
        },
      ],
      totalAmount: 2000,
      escrowStatus: status,
    });

  const actor = { _id: new mongoose.Types.ObjectId(), role: 'buyer' };

  test('allows valid happy-path transitions: PENDING_PAYMENT -> LOCKED -> SHIPPED -> DELIVERED -> RELEASED', () => {
    const order = makeOrder('PENDING_PAYMENT');
    order.transitionEscrow('LOCKED', { _id: null, role: 'system' }, 'Paid');
    order.transitionEscrow('SHIPPED', { _id: actor._id, role: 'seller' }, 'Shipped');
    order.transitionEscrow('DELIVERED', actor, 'Delivered');
    order.transitionEscrow('RELEASED', actor, 'Released');

    expect(order.escrowStatus).toBe('RELEASED');
    expect(order.escrowHistory).toHaveLength(4);
    expect(order.shippedAt).toBeInstanceOf(Date);
    expect(order.deliveredAt).toBeInstanceOf(Date);
    expect(order.releasedAt).toBeInstanceOf(Date);
  });

  test('rejects skipping states (e.g. LOCKED -> RELEASED)', () => {
    const order = makeOrder('LOCKED');
    expect(() => order.transitionEscrow('RELEASED', actor)).toThrow(/Invalid escrow transition/);
  });

  test('rejects transitions out of terminal states (RELEASED, REFUNDED, RETURNED)', () => {
    for (const terminal of ['RELEASED', 'REFUNDED', 'RETURNED']) {
      const order = makeOrder(terminal);
      expect(() => order.transitionEscrow('ON_HOLD', actor)).toThrow(/terminal state/);
    }
  });
});

describe('Atomic Escrow Wallet Operations (escrow.js)', () => {
  test('lockFunds -> releaseFunds maintains accurate spendable & escrow balances and deducts 2.5% fee', async () => {
    await SystemSetting.create({ platformFeePercent: 2.5 });

    const buyer = await User.create({
      name: 'Buyer One',
      email: 'buyer1@test.bd',
      password: 'Password123!',
      role: 'buyer',
      wallet: { balance: 1000, escrowBalance: 0 },
    });

    const seller = await User.create({
      name: 'Seller One',
      email: 'seller1@test.bd',
      password: 'Password123!',
      role: 'seller',
      wallet: { balance: 0, escrowBalance: 0 },
    });

    const orderId = new mongoose.Types.ObjectId();

    // 1. Lock 600 BDT in escrow
    const lockSession = await mongoose.startSession();
    lockSession.startTransaction();
    await lockFunds(lockSession, { buyerId: buyer._id, amount: 600, orderId });
    await lockSession.commitTransaction();
    lockSession.endSession();

    const buyerAfterLock = await User.findById(buyer._id);
    expect(buyerAfterLock.wallet.balance).toBe(400);
    expect(buyerAfterLock.wallet.escrowBalance).toBe(600);
    // Regression check for Phase 1 fix: availableBalance must NOT double-subtract escrowBalance
    expect(buyerAfterLock.availableBalance).toBe(400);

    // 2. Release 600 BDT to seller (2.5% fee = 15, seller receives 585)
    const releaseSession = await mongoose.startSession();
    releaseSession.startTransaction();
    const { sellerReceives, platformFee } = await releaseFunds(releaseSession, {
      buyerId: buyer._id,
      sellerId: seller._id,
      amount: 600,
      orderId,
      initiatedBy: buyer._id,
    });
    await releaseSession.commitTransaction();
    releaseSession.endSession();

    expect(platformFee).toBe(15);
    expect(sellerReceives).toBe(585);

    const buyerAfterRelease = await User.findById(buyer._id);
    const sellerAfterRelease = await User.findById(seller._id);
    expect(buyerAfterRelease.wallet.escrowBalance).toBe(0);
    expect(buyerAfterRelease.wallet.balance).toBe(400);
    expect(sellerAfterRelease.wallet.balance).toBe(585);

    const feeTx = await Transaction.findOne({ order: orderId, type: 'FEE' });
    expect(feeTx).not.toBeNull();
    expect(feeTx.amount).toBe(15);
  });

  test('refundFunds returns escrowed funds back to buyer spendable balance', async () => {
    const buyer = await User.create({
      name: 'Buyer Refund',
      email: 'buyer.refund@test.bd',
      password: 'Password123!',
      role: 'buyer',
      wallet: { balance: 500, escrowBalance: 0 },
    });

    const orderId = new mongoose.Types.ObjectId();
    const s1 = await mongoose.startSession();
    s1.startTransaction();
    await lockFunds(s1, { buyerId: buyer._id, amount: 300, orderId });
    await s1.commitTransaction();
    s1.endSession();

    const s2 = await mongoose.startSession();
    s2.startTransaction();
    await refundFunds(s2, { buyerId: buyer._id, amount: 300, orderId, initiatedBy: buyer._id });
    await s2.commitTransaction();
    s2.endSession();

    const refreshed = await User.findById(buyer._id);
    expect(refreshed.wallet.balance).toBe(500);
    expect(refreshed.wallet.escrowBalance).toBe(0);
    expect(refreshed.availableBalance).toBe(500);
  });
});
