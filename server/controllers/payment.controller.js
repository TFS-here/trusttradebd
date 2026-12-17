const mongoose = require('mongoose');
const PaymentService = require('../services/payment.service');
const Order = require('../models/Order.model');
const { getTrustedPrimaryClientUrl } = require('../utils/urlSecurity');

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

module.exports = {
  initiatePayment,
  handleIPN,
  handleSuccess,
  handleFail,
  handleCancel,
};
