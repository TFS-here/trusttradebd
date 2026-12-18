const crypto = require('crypto');
const mongoose = require('mongoose');
const Order = require('../models/Order.model');
const Product = require('../models/Product.model');
const User = require('../models/User.model');
const { releaseFunds } = require('../utils/escrow');
const OrderService = require('../services/order.service');
const ApiError = require('../utils/apiError');

const PLACEHOLDER_WEBHOOK_SECRETS = new Set([
  'your_pathao_webhook_secret',
  'your_pathao_webhook_integration_secret',
]);

function isConfiguredSecret(value) {
  return typeof value === 'string' && value.trim().length > 0 && !PLACEHOLDER_WEBHOOK_SECRETS.has(value.trim());
}

function safeCompareSecret(provided, expected) {
  if (typeof provided !== 'string' || !isConfiguredSecret(expected)) return false;
  const a = Buffer.from(provided.trim(), 'utf8');
  const b = Buffer.from(expected.trim(), 'utf8');
  if (a.length !== b.length) return false;
  return crypto.timingSafeEqual(a, b);
}

// ── Pathao status → human label map ──────────────────────────────
const PATHAO_STATUS_LABELS = {
  Pickup_Requested: 'Pickup Requested',
  On_The_Way:       'In Transit',
  Delivered:        'Delivered',
  Partial_Delivery: 'Partial Delivery',
  Return_In_Transit: 'Returning',
  Returned:         'Returned to Seller',
  // Sandbox aliases
  pickup_requested: 'Pickup Requested',
  on_the_way:       'In Transit',
  delivered:        'Delivered',
};

/**
 * Pathao Webhook Handler
 * ─────────────────────────────────────────────────────────────────
 * Handles ALL Pathao status events — not just "Delivered".
 * Saves every event to courierStatusHistory for live tracking.
 * Only triggers DELIVERED escrow transition when status === 'Delivered'.
 */
exports.pathaoWebhook = async (req, res, next) => {
  try {
    const expectedSecret = process.env.PATHAO_WEBHOOK_SECRET;
    const integrationSecret = process.env.PATHAO_WEBHOOK_INTEGRATION_SECRET;
    const providedSecret =
      req.headers['x-pathao-signature'] ||
      req.headers['x-pathao-secret'] ||
      req.headers['authorization'];

    const isAuthenticated = safeCompareSecret(providedSecret, expectedSecret);

    // ── Integration Handshake ─────────────────────────────────────
    // Never echo PATHAO_WEBHOOK_SECRET to unauthenticated callers.
    // Only allow unauthenticated handshake when a distinct PATHAO_WEBHOOK_INTEGRATION_SECRET is explicitly set.
    if (req.body?.event === 'webhook_integration') {
      const canUseSeparateIntegrationSecret =
        isConfiguredSecret(integrationSecret) &&
        (!isConfiguredSecret(expectedSecret) || integrationSecret.trim() !== expectedSecret.trim());

      if (isAuthenticated && isConfiguredSecret(expectedSecret)) {
        res.setHeader(
          'X-Pathao-Merchant-Webhook-Integration-Secret',
          canUseSeparateIntegrationSecret ? integrationSecret.trim() : expectedSecret.trim()
        );
        return res.status(202).json({ received: true });
      }

      if (canUseSeparateIntegrationSecret) {
        res.setHeader('X-Pathao-Merchant-Webhook-Integration-Secret', integrationSecret.trim());
        return res.status(202).json({ received: true });
      }

      return res.status(401).json({ received: false, message: 'Unauthorized webhook handshake.' });
    }

    // ── Verify secret (fail closed if unset or mismatched) ────────
    if (!isConfiguredSecret(expectedSecret)) {
      console.error('🚨 Pathao webhook rejected: PATHAO_WEBHOOK_SECRET is not configured.');
      return res.status(503).json({ received: false, message: 'Webhook authentication not configured.' });
    }

    if (!isAuthenticated) {
      console.warn('⚠️  Pathao webhook rejected: invalid or missing webhook signature.');
      return res.status(401).json({ received: false, message: 'Invalid webhook signature.' });
    }

    const { consignment_id, status } = req.body || {};
    if (typeof consignment_id !== 'string' || typeof status !== 'string') {
      return res.status(400).json({ received: false, message: 'Invalid webhook payload.' });
    }

    const cleanConsignmentId = consignment_id.trim();
    const normalizedStatus = status.trim();

    if (!cleanConsignmentId || !normalizedStatus) {
      return res.status(400).json({ received: false, message: 'Missing consignment_id or status.' });
    }

    // Find order by tracking number
    const order = await Order.findOne({ trackingNumber: cleanConsignmentId });
    if (!order) {
      console.warn(`⚠️  Pathao webhook: no order found for consignment_id=${cleanConsignmentId}`);
      return res.status(200).json({ received: true });
    }

    // ── Save courier status to timeline ───────────────────────────
    const label = PATHAO_STATUS_LABELS[normalizedStatus] || normalizedStatus;
    order.courierStatus = label;
    order.courierStatusHistory.push({ status: label, timestamp: new Date() });

    // ── Handle Delivered ──────────────────────────────────────────
    const isDelivered = ['delivered', 'Delivered'].includes(normalizedStatus);
    let transitionedToDelivered = false;
    if (isDelivered && order.escrowStatus === 'SHIPPED') {
      const releaseDate = new Date();
      releaseDate.setHours(releaseDate.getHours() + 24); // 24-hour buyer inspection window

      const systemActor = { _id: null, role: 'system' };
      order.transitionEscrow('DELIVERED', systemActor, 'Pathao Webhook: Item Delivered.');
      order.escrowReleaseDate = releaseDate;
      transitionedToDelivered = true;
      console.log(`✅ Order ${order._id} marked DELIVERED. Escrow auto-releases at ${releaseDate}`);
    }

    await order.save();
    if (transitionedToDelivered) {
      OrderService.notifyOrderDelivered(order._id);
    }
    return res.status(200).json({ received: true });
  } catch (error) {
    console.error('Pathao webhook error:', error.message);
    return res.status(200).json({ received: true }); // Always ACK to Pathao
  }
};

const runEscrowAutoRelease = async () => {
  console.log('⏳ [Cron] Running Escrow Auto-Release...');
  const now = new Date();
  const pendingReleaseOrders = await Order.find({
    escrowStatus: 'DELIVERED',
    escrowReleaseDate: { $lte: now },
  });

  console.log(`[Cron] ${pendingReleaseOrders.length} order(s) eligible for auto-release.`);

  let releasedCount = 0;
  for (const order of pendingReleaseOrders) {
    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      const lockedOrder = await Order.findById(order._id).session(session);
      if (!lockedOrder || lockedOrder.escrowStatus !== 'DELIVERED') {
        await session.abortTransaction();
        continue;
      }

      const { sellerReceives, platformFee } = await releaseFunds(session, {
        buyerId: lockedOrder.buyer,
        sellerId: lockedOrder.seller,
        amount: lockedOrder.totalAmount,
        orderId: lockedOrder._id,
        initiatedBy: null,
      });

      await User.findByIdAndUpdate(
        lockedOrder.seller,
        { $inc: { 'sellerProfile.totalSales': 1 } },
        { session }
      );

      lockedOrder.sellerReceives = sellerReceives;
      lockedOrder.platformFee = platformFee;

      const systemActor = { _id: null, role: 'system' };
      lockedOrder.transitionEscrow(
        'RELEASED',
        systemActor,
        'Auto-released: 24-hour buyer inspection window expired.'
      );

      await lockedOrder.save({ session });
      await session.commitTransaction();
      releasedCount += 1;
      console.log(`✅ [Cron] Auto-released order ${lockedOrder._id}`);
    } catch (err) {
      await session.abortTransaction();
      console.error(`❌ [Cron] Failed to release order ${order._id}:`, err.message);
    } finally {
      session.endSession();
    }
  }

  // Also release stock reserved by abandoned unpaid SSLCommerz orders (> 1 hour old)
  const oneHourAgo = new Date(now.getTime() - 60 * 60 * 1000);
  const staleUnpaidOrders = await Order.find({
    escrowStatus: 'PENDING_PAYMENT',
    paymentStatus: 'PENDING',
    createdAt: { $lte: oneHourAgo },
  });

  let expiredCount = 0;
  for (const unpaid of staleUnpaidOrders) {
    const session = await mongoose.startSession();
    session.startTransaction();
    try {
      const locked = await Order.findById(unpaid._id).session(session);
      if (!locked || locked.escrowStatus !== 'PENDING_PAYMENT') {
        await session.abortTransaction();
        continue;
      }

      locked.transitionEscrow(
        'EXPIRED',
        { _id: null, role: 'system' },
        'Auto-expired: abandoned unpaid checkout after 1 hour; reserved stock restored.'
      );
      locked.paymentStatus = 'FAILED';

      for (const item of locked.items) {
        await Product.findOneAndUpdate(
          { _id: item.product, isBanned: false },
          { $inc: { stock: item.quantity }, $set: { isActive: true } },
          { session }
        );
      }

      await locked.save({ session });
      await session.commitTransaction();
      expiredCount += 1;
    } catch (err) {
      await session.abortTransaction();
      console.error(`❌ [Cron] Failed to expire unpaid order ${unpaid._id}:`, err.message);
    } finally {
      session.endSession();
    }
  }

  return { eligible: pendingReleaseOrders.length, released: releasedCount, expiredUnpaid: expiredCount };
};

/**
 * Vercel Serverless / External Cron endpoint for auto-release.
 * Protected by CRON_SECRET Bearer token using timing-safe comparison.
 */
exports.triggerAutoReleaseCron = async (req, res) => {
  const cronSecret = process.env.CRON_SECRET;
  if (!isConfiguredSecret(cronSecret)) {
    return res.status(503).json({ status: 'fail', message: 'CRON_SECRET is not configured.' });
  }

  const authHeader = req.headers.authorization;
  const provided =
    typeof authHeader === 'string' && authHeader.startsWith('Bearer ')
      ? authHeader.slice(7).trim()
      : '';

  if (!safeCompareSecret(provided, cronSecret)) {
    return res.status(401).json({ status: 'fail', message: 'Unauthorized cron trigger.' });
  }

  try {
    const result = await runEscrowAutoRelease();
    return res.status(200).json({ status: 'success', data: result });
  } catch (error) {
    console.error('[Cron] Auto-release HTTP trigger error:', error);
    return res.status(500).json({ status: 'error', message: 'Escrow auto-release failed.' });
  }
};

/**
 * Escrow Auto-Release Cron Job
 * ─────────────────────────────────────────────────────────────────
 * Runs every hour.
 * Releases funds for DELIVERED orders past their 24h window.
 */
const startEscrowReleaseCron = (cron) => {
  cron.schedule('0 * * * *', async () => {
    try {
      await runEscrowAutoRelease();
    } catch (error) {
      console.error('[Cron] Escrow release error:', error);
    }
  });
};

/**
 * Stale Order Alert Cron Job
 * ─────────────────────────────────────────────────────────────────
 * Runs once a day at midnight.
 * Alerts (logs) orders still in SHIPPED state after 14 days.
 * In production this could send an email to the admin.
 */
const startStaleOrderCron = (cron) => {
  cron.schedule('0 0 * * *', async () => {
    console.log('🔍 [Cron] Checking for stale SHIPPED orders...');
    try {
      const fourteenDaysAgo = new Date();
      fourteenDaysAgo.setDate(fourteenDaysAgo.getDate() - 14);

      const staleOrders = await Order.find({
        escrowStatus: 'SHIPPED',
        shippedAt:    { $lte: fourteenDaysAgo },
      }).populate('buyer seller', 'name email');

      if (staleOrders.length > 0) {
        console.warn(`⚠️  [Cron] ALERT: ${staleOrders.length} order(s) stuck in SHIPPED for 14+ days:`);
        staleOrders.forEach(o => {
          console.warn(`   → Order ${o._id} | Buyer: ${o.buyer?.email} | Seller: ${o.seller?.email} | Tracking: ${o.trackingNumber}`);
        });
        // TODO: send email to admin when email service is set up
      } else {
        console.log('[Cron] No stale orders found.');
      }
    } catch (error) {
      console.error('[Cron] Stale order check error:', error);
    }
  });
};

/**
 * Start all cron jobs. Called from server.js on startup.
 */
exports.startEscrowCronJob = () => {
  const cron = require('node-cron');
  startEscrowReleaseCron(cron);
  startStaleOrderCron(cron);
  console.log('🕐 Escrow auto-release cron started (hourly).');
  console.log('🔍 Stale order alert cron started (daily midnight).');
};
