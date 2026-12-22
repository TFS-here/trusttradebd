const mongoose = require('mongoose');
const PaymentService = require('../services/payment.service');
const Order = require('../models/Order.model');
const WalletDeposit = require('../models/WalletDeposit.model');
const {
  settleDemoWalletDeposit,
  markDemoWalletDepositFailed,
} = require('./wallet.controller');
const { getTrustedPrimaryClientUrl } = require('../utils/urlSecurity');
const {
  isDemoGatewayEnabled,
  verifyDemoCheckoutToken,
  renderDemoCheckoutHtml,
  renderDemoStatusHtml,
} = require('../utils/demoPaymentGateway');

const ALLOWED_DEMO_METHODS = new Set([
  'bKash Sandbox',
  'Nagad Sandbox',
  'VISA / MasterCard Test',
]);

/**
 * Payment Controller — Thin HTTP layer delegating to PaymentService.
 */

/**
 * POST /api/payment/initiate
 * Initiate SSLCommerz checkout session.
 */
const initiatePayment = async (req, res, next) => {
  try {
    const { orderId, callbackBaseUrl } = req.body;
    const data = await PaymentService.initiateGatewaySession({
      orderId,
      user: req.user,
      callbackBaseUrl,
    });

    return res.status(200).json({
      status: 'success',
      message: 'Payment session created. Redirect buyer to the gateway.',
      data,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/payment/ipn
 * IPN Webhook from SSLCommerz.
 */
const handleIPN = async (req, res, next) => {
  try {
    const { val_id, tran_id } = req.body;
    const result = await PaymentService.processIpnWebhook({
      val_id,
      tran_id,
      reqMarkFailed: req._markIdempotencyFailed,
    });

    if (!result.success) {
      return res.status(200).json({
        status: 'fail',
        message: result.message,
      });
    }

    return res.status(200).json({
      status: 'success',
      message: result.message,
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/payment/success
 * Browser redirect from SSLCommerz.
 */
const handleSuccess = async (req, res) => {
  const clientUrl = getTrustedPrimaryClientUrl();
  const orderId = req.body?.value_a;
  const redirectBase =
    orderId && mongoose.isValidObjectId(orderId)
      ? `${clientUrl}/orders/${orderId}`
      : `${clientUrl}/orders`;

  try {
    const { val_id, tran_id } = req.body || {};
    if (
      typeof val_id === 'string' &&
      val_id.trim() &&
      typeof tran_id === 'string' &&
      tran_id.trim()
    ) {
      const result = await PaymentService.processIpnWebhook({
        val_id: val_id.trim(),
        tran_id: tran_id.trim(),
      });
      if (!result?.success) {
        return res.redirect(`${redirectBase}?payment=failed`);
      }
    }
    return res.redirect(`${redirectBase}?payment=success`);
  } catch (err) {
    console.error('[PaymentController] Success processing error:', err.message);
    return res.redirect(`${redirectBase}?payment=failed`);
  }
};

/**
 * POST /api/payment/fail
 * Browser redirect on failure.
 */
const handleFail = async (req, res) => {
  const clientUrl = getTrustedPrimaryClientUrl();
  try {
    const { value_a: orderId, tran_id } = req.body || {};
    if (
      orderId &&
      mongoose.isValidObjectId(orderId) &&
      typeof tran_id === 'string' &&
      tran_id.trim()
    ) {
      await Order.findOneAndUpdate(
        {
          _id: orderId,
          'sslcommerz.tran_id': tran_id.trim(),
          paymentStatus: 'PENDING',
          escrowStatus: 'PENDING_PAYMENT',
        },
        { $set: { paymentStatus: 'FAILED' } }
      );
      console.warn(`[PaymentController] Payment failed for order: ${orderId}, tran_id: ${tran_id}`);
      return res.redirect(`${clientUrl}/orders/${orderId}?payment=failed`);
    }
    return res.redirect(`${clientUrl}/orders?payment=failed`);
  } catch (err) {
    console.error('[PaymentController] Fail redirect error:', err.message);
    return res.redirect(`${clientUrl}/orders?payment=failed`);
  }
};

/**
 * POST /api/payment/cancel
 * Browser redirect on cancellation.
 */
const handleCancel = async (req, res) => {
  const clientUrl = getTrustedPrimaryClientUrl();
  try {
    const orderId = req.body?.value_a;
    if (orderId && mongoose.isValidObjectId(orderId)) {
      return res.redirect(`${clientUrl}/orders/${orderId}?payment=cancelled`);
    }
    return res.redirect(`${clientUrl}/orders?payment=cancelled`);
  } catch (err) {
    console.error('[PaymentController] Cancel redirect error:', err.message);
    return res.redirect(`${clientUrl}/orders?payment=cancelled`);
  }
};

/**
 * GET /api/payment/demo-checkout
 * Renders the interactive CSP-compliant Sandbox Demo Checkout page when
 * SSLCommerz sandbox is unreachable or demo mode is enabled.
 */
const renderDemoCheckout = async (req, res) => {
  const clientUrl = getTrustedPrimaryClientUrl();
  res.set('Cache-Control', 'no-store');

  if (!isDemoGatewayEnabled()) {
    return res.status(403).type('html').send(
      renderDemoStatusHtml({
        title: 'Demo Gateway Disabled',
        message: 'Sandbox demo checkout is only active when SSLCommerz sandbox mode is enabled.',
        backUrl: clientUrl,
      })
    );
  }

  const token = typeof req.query.token === 'string' ? req.query.token : '';
  const payload = verifyDemoCheckoutToken(token);
  if (!payload) {
    return res.status(400).type('html').send(
      renderDemoStatusHtml({
        title: 'Payment Session Expired',
        message: 'This demo checkout link is invalid or expired. Start a fresh payment from your wallet or checkout page.',
        backUrl: `${clientUrl}/wallet`,
        backLabel: 'Back to Wallet',
      })
    );
  }

  try {
    if (payload.kind === 'wallet') {
      const depositDoc = await WalletDeposit.findOne({
        tran_id: payload.tran_id,
        user: payload.userId,
      }).lean();

      if (!depositDoc) {
        return res.status(404).type('html').send(
          renderDemoStatusHtml({
            title: 'Deposit Not Found',
            message: 'Could not find the pending wallet deposit for this session.',
            backUrl: `${clientUrl}/wallet`,
            backLabel: 'Back to Wallet',
          })
        );
      }

      if (depositDoc.status !== 'PENDING') {
        const isCompleted = depositDoc.status === 'COMPLETED';
        return res.status(200).type('html').send(
          renderDemoStatusHtml({
            title: isCompleted ? 'Deposit Already Completed' : 'Deposit Session Closed',
            message: isCompleted
              ? 'This wallet top-up has already been verified and credited.'
              : 'This deposit session is no longer pending.',
            backUrl: `${clientUrl}/wallet?payment=${isCompleted ? 'success' : 'failed'}`,
            backLabel: 'Return to Wallet',
          })
        );
      }

      return res.status(200).type('html').send(
        renderDemoCheckoutHtml({
          kind: 'wallet',
          tranId: depositDoc.tran_id,
          amount: depositDoc.amount,
          title: payload.title || 'Wallet Top-Up',
          customerName: payload.customerName,
          token,
        })
      );
    }

    if (!mongoose.isValidObjectId(payload.orderId)) {
      return res.status(400).type('html').send(
        renderDemoStatusHtml({
          title: 'Invalid Order Reference',
          message: 'This demo checkout session references an invalid order.',
          backUrl: `${clientUrl}/orders`,
          backLabel: 'Back to Orders',
        })
      );
    }

    const order = await Order.findById(payload.orderId).lean();
    if (!order || order.buyer.toString() !== payload.userId) {
      return res.status(404).type('html').send(
        renderDemoStatusHtml({
          title: 'Order Not Found',
          message: 'Could not find the order associated with this checkout session.',
          backUrl: `${clientUrl}/orders`,
          backLabel: 'Back to Orders',
        })
      );
    }

    if (order.paymentStatus !== 'PENDING' || (order.sslcommerz?.tran_id || '').trim() !== payload.tran_id) {
      const settled = order.paymentStatus === 'ESCROWED';
      return res.status(200).type('html').send(
        renderDemoStatusHtml({
          title: settled ? 'Order Already Escrowed' : 'Checkout Session Closed',
          message: settled
            ? 'Funds for this order are already verified and locked in escrow.'
            : 'This checkout session is expired or superseded by a newer attempt.',
          backUrl: `${clientUrl}/orders/${order._id}${settled ? '?payment=success' : ''}`,
          backLabel: 'View Order',
        })
      );
    }

    return res.status(200).type('html').send(
      renderDemoCheckoutHtml({
        kind: 'order',
        tranId: payload.tran_id,
        amount: order.totalAmount,
        title: payload.title || `Order #${order._id.toString().slice(-6)}`,
        customerName: payload.customerName,
        token,
      })
    );
  } catch (err) {
    console.error('[PaymentController] Demo checkout render error:', err.message);
    return res.status(500).type('html').send(
      renderDemoStatusHtml({
        title: 'Checkout Unavailable',
        message: 'Unable to load demo checkout details right now.',
        backUrl: clientUrl,
      })
    );
  }
};

/**
 * POST /api/payment/demo-checkout/complete
 * Processes the buyer's simulated payment choice and redirects back to Web/WebView.
 */
const completeDemoCheckout = async (req, res) => {
  const clientUrl = getTrustedPrimaryClientUrl();
  res.set('Cache-Control', 'no-store');

  if (!isDemoGatewayEnabled()) {
    return res.status(403).type('html').send(
      renderDemoStatusHtml({
        title: 'Demo Gateway Disabled',
        message: 'Sandbox demo settlement is disabled in live gateway mode.',
        backUrl: clientUrl,
      })
    );
  }

  const token = typeof req.body?.token === 'string' ? req.body.token : '';
  const action = String(req.body?.action || '').trim().toLowerCase();
  const method = ALLOWED_DEMO_METHODS.has(req.body?.method)
    ? req.body.method
    : 'bKash Sandbox';

  const payload = verifyDemoCheckoutToken(token);
  if (!payload) {
    return res.status(400).type('html').send(
      renderDemoStatusHtml({
        title: 'Payment Session Expired',
        message: 'This demo checkout session expired before completion. Please try again.',
        backUrl: `${clientUrl}/wallet?payment=failed`,
        backLabel: 'Return to Wallet',
      })
    );
  }

  try {
    if (payload.kind === 'wallet') {
      if (action === 'success') {
        const result = await settleDemoWalletDeposit({
          tran_id: payload.tran_id,
          userId: payload.userId,
          amount: payload.amount,
          methodLabel: method,
        });
        if (!result.ok) {
          console.warn('[DemoCheckout] Wallet deposit settlement rejected:', {
            reason: result.reason,
            tran_id: payload.tran_id,
          });
        }
        return res.redirect(`${clientUrl}/wallet?payment=${result.ok ? 'success' : 'failed'}`);
      }

      console.info('[DemoCheckout] Wallet deposit cancelled/failed by user action:', {
        action,
        tran_id: payload.tran_id,
      });
      await markDemoWalletDepositFailed({
        tran_id: payload.tran_id,
        userId: payload.userId,
      });
      return res.redirect(`${clientUrl}/wallet?payment=failed`);
    }

    const validOrderId = mongoose.isValidObjectId(payload.orderId);
    const orderBase = validOrderId ? `${clientUrl}/orders/${payload.orderId}` : `${clientUrl}/orders`;

    if (action === 'success') {
      const result = await PaymentService.settleDemoOrderPayment({
        orderId: payload.orderId,
        tranId: payload.tran_id,
        buyerId: payload.userId,
        amount: payload.amount,
        methodLabel: method,
      });
      if (!result.success) {
        console.warn('[DemoCheckout] Order escrow settlement rejected:', {
          message: result.message,
          orderId: payload.orderId,
          tran_id: payload.tran_id,
        });
      }
      return res.redirect(`${orderBase}?payment=${result.success ? 'success' : 'failed'}`);
    }

    if (action === 'fail' && validOrderId) {
      await Order.findOneAndUpdate(
        {
          _id: payload.orderId,
          buyer: payload.userId,
          'sslcommerz.tran_id': payload.tran_id,
          paymentStatus: 'PENDING',
          escrowStatus: 'PENDING_PAYMENT',
        },
        { $set: { paymentStatus: 'FAILED' } }
      );
      return res.redirect(`${orderBase}?payment=failed`);
    }

    return res.redirect(`${orderBase}?payment=cancelled`);
  } catch (err) {
    console.error('[PaymentController] Demo checkout completion error:', err.message);
    if (payload.kind === 'order' && mongoose.isValidObjectId(payload.orderId)) {
      return res.redirect(`${clientUrl}/orders/${payload.orderId}?payment=failed`);
    }
    return res.redirect(`${clientUrl}/wallet?payment=failed`);
  }
};

module.exports = {
  initiatePayment,
  handleIPN,
  handleSuccess,
  handleFail,
  handleCancel,
  renderDemoCheckout,
  completeDemoCheckout,
};
