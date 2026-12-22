const crypto = require('crypto');
const https = require('https');
const mongoose = require('mongoose');
const SSLCommerzPayment = require('sslcommerz-lts');
const Order = require('../models/Order.model');
const User = require('../models/User.model');
const Transaction = require('../models/Transaction.model');
const ApiError = require('../utils/apiError');
const env = require('../config/env');
const { sendOrderConfirmationEmail } = require('../utils/sendEmail');
const { resolveSafeApiCallbackUrl, getTrustedPrimaryClientUrl } = require('../utils/urlSecurity');
const {
  formatCustomerName,
  formatCustomerEmail,
  formatCustomerPhone,
  formatPostcode,
  extractSafeGatewayReason,
} = require('../utils/sslcommerzHelpers');
const { initSslcommerzOrDemo } = require('../utils/demoPaymentGateway');
const { runWithTransactionRetry } = require('../utils/runWithTransactionRetry');

const VALIDATION_URL_SANDBOX = 'https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php';
const VALIDATION_URL_LIVE = 'https://securepay.sslcommerz.com/validator/api/validationserverAPI.php';

class PaymentService {
  /**
   * Server-to-server verification with SSLCommerz Validation API
   */
  static verifyPaymentWithSSLCommerz(valId) {
    return new Promise((resolve, reject) => {
      const baseUrl = env.SSLC.IS_SANDBOX ? VALIDATION_URL_SANDBOX : VALIDATION_URL_LIVE;
      const queryParams = new URLSearchParams({
        val_id: valId,
        store_id: env.SSLC.STORE_ID,
        store_passwd: env.SSLC.STORE_PASSWD,
        format: 'json',
      });

      const fullUrl = `${baseUrl}?${queryParams.toString()}`;

      const req = https.get(fullUrl, { timeout: 15000 }, (res) => {
        let data = '';
        res.on('data', (chunk) => {
          data += chunk;
        });
        res.on('end', () => {
          try {
            const parsed = JSON.parse(data);
            resolve(parsed);
          } catch (parseErr) {
            reject(new Error(`SSLCommerz validation response is not valid JSON: ${data.substring(0, 200)}`));
          }
        });
      });

      req.on('error', (err) => {
        reject(new Error(`SSLCommerz validation network error: ${err.message}`));
      });

      req.on('timeout', () => {
        req.destroy();
        reject(new Error('SSLCommerz validation request timed out (15s).'));
      });
    });
  }

  /**
   * Initiate SSLCommerz checkout session for an order
   */
  static async initiateGatewaySession({ orderId, user, callbackBaseUrl }) {
    if (!orderId) {
      throw ApiError.badRequest('orderId is required.');
    }

    const effectiveApiUrl = resolveSafeApiCallbackUrl(callbackBaseUrl);
    const order = await Order.findById(orderId);
    if (!order) {
      throw ApiError.notFound('Order');
    }

    if (order.buyer.toString() !== user._id.toString()) {
      throw ApiError.forbidden('You can only pay for your own orders.');
    }

    if (order.paymentStatus !== 'PENDING') {
      throw ApiError.badRequest(
        `This order has already been ${order.paymentStatus.toLowerCase()}. Cannot re-initiate payment.`
      );
    }

    if (order.paymentMethod !== 'sslcommerz') {
      throw ApiError.badRequest('This order is not configured for SSLCommerz payment.');
    }

    const tran_id = `TTBD_${Date.now()}_${order._id.toString().slice(-8)}`;
    const buyer = await User.findById(order.buyer).select('name email phone');

    const sslData = {
      total_amount: order.totalAmount, // Server-side validated price
      currency: 'BDT',
      tran_id: tran_id,
      success_url: `${effectiveApiUrl}/api/payment/success`,
      fail_url: `${effectiveApiUrl}/api/payment/fail`,
      cancel_url: `${effectiveApiUrl}/api/payment/cancel`,
      ipn_url: `${effectiveApiUrl}/api/payment/ipn`,
      shipping_method: 'Courier',
      product_name: order.items.map((i) => i.title).join(', ').substring(0, 255),
      product_category: 'Marketplace',
      product_profile: 'physical-goods',
      cus_name: formatCustomerName(buyer?.name, 'TrustTrade Buyer'),
      cus_email: formatCustomerEmail(buyer?.email, 'buyer@trusttrade.bd'),
      cus_add1: order.shippingAddress?.address || 'Dhaka',
      cus_add2: order.shippingAddress?.district || 'Dhaka',
      cus_city: order.shippingAddress?.city || 'Dhaka',
      cus_state: order.shippingAddress?.district || 'Dhaka',
      cus_postcode: formatPostcode(order.shippingAddress?.postalCode, '1000'),
      cus_country: 'Bangladesh',
      cus_phone: formatCustomerPhone(order.shippingAddress?.phone || buyer?.phone, '01700000000'),
      cus_fax: formatCustomerPhone(order.shippingAddress?.phone || buyer?.phone, '01700000000'),
      ship_name: formatCustomerName(order.shippingAddress?.fullName || buyer?.name, 'Buyer'),
      ship_add1: order.shippingAddress?.address || 'Dhaka',
      ship_add2: order.shippingAddress?.district || 'Dhaka',
      ship_city: order.shippingAddress?.city || 'Dhaka',
      ship_state: order.shippingAddress?.district || 'Dhaka',
      ship_postcode: formatPostcode(order.shippingAddress?.postalCode, '1000'),
      ship_country: 'Bangladesh',
      value_a: order._id.toString(),
      value_b: order.buyer.toString(),
      value_c: order.totalAmount.toString(),
      value_d: order.seller.toString(),
    };

    const sslcz = new SSLCommerzPayment(
      env.SSLC.STORE_ID,
      env.SSLC.STORE_PASSWD,
      !env.SSLC.IS_SANDBOX
    );
    const initResult = await initSslcommerzOrDemo({
      sslcz,
      sslData,
      effectiveApiUrl,
      demoContext: {
        kind: 'order',
        tran_id,
        userId: user._id.toString(),
        amount: order.totalAmount,
        orderId: order._id.toString(),
        title: sslData.product_name,
        customerName: sslData.cus_name,
      },
    });

    if (!initResult?.GatewayPageURL) {
      const apiResponse = initResult?.apiResponse;
      console.error('[PaymentService] SSLCommerz init failed:', {
        status: apiResponse?.status,
        failedreason: apiResponse?.failedreason,
        message: apiResponse?.message,
        storeConfigured: Boolean(env.SSLC.STORE_ID && env.SSLC.STORE_PASSWD),
        isSandbox: env.SSLC.IS_SANDBOX,
        callbackBase: effectiveApiUrl,
      });
      if (!env.SSLC.STORE_ID || !env.SSLC.STORE_PASSWD) {
        throw ApiError.internal(
          'SSLCommerz payment gateway is not configured on the server (missing store credentials).'
        );
      }
      const gatewayReason = extractSafeGatewayReason(
        apiResponse,
        env.SSLC.STORE_ID,
        env.SSLC.STORE_PASSWD
      );
      throw ApiError.internal(
        gatewayReason
          ? `Payment gateway initialisation failed: ${gatewayReason}`
          : 'Payment gateway initialisation failed. Please verify SSLCommerz credentials and sandbox setting.'
      );
    }

    order.sslcommerz = {
      ...order.sslcommerz,
      tran_id: tran_id,
    };
    await order.save();

    return {
      GatewayPageURL: initResult.GatewayPageURL,
      tran_id: tran_id,
      demoMode: initResult.isDemoGateway,
    };
  }

  /**
   * Process IPN webhook with full server-side validation & ACID session
   */
  static async processIpnWebhook({ val_id, tran_id, reqMarkFailed }) {
    if (!val_id || !tran_id || typeof val_id !== 'string' || typeof tran_id !== 'string') {
      throw ApiError.badRequest('Missing val_id or tran_id.');
    }

    let validationResponse;
    try {
      validationResponse = await this.verifyPaymentWithSSLCommerz(val_id);
    } catch (networkErr) {
      if (reqMarkFailed) await reqMarkFailed();
      throw ApiError.internal('Payment validation temporarily unavailable. Will retry.');
    }

    const sslStatus = validationResponse.status;
    const sslAmount = parseFloat(validationResponse.amount);
    const sslCurrency = validationResponse.currency_type || validationResponse.currency;
    const sslTranId = validationResponse.tran_id;

    if (sslStatus !== 'VALID' && sslStatus !== 'VALIDATED') {
      if (reqMarkFailed) await reqMarkFailed();
      return { success: false, message: `Payment validation failed. Status: ${sslStatus}` };
    }

    if (!sslTranId || sslTranId !== tran_id.trim()) {
      if (reqMarkFailed) await reqMarkFailed();
      return { success: false, message: 'Transaction ID mismatch with gateway validation.' };
    }

    const order = await Order.findOne({ 'sslcommerz.tran_id': sslTranId });
    if (!order) {
      if (reqMarkFailed) await reqMarkFailed();
      return { success: false, message: 'Order not found for this transaction.' };
    }

    const expectedAmount = order.totalAmount;
    if (Math.abs(sslAmount - expectedAmount) > 0.01) {
      if (reqMarkFailed) await reqMarkFailed();
      return { success: false, message: 'Payment amount does not match order total.' };
    }

    if (sslCurrency && sslCurrency !== 'BDT') {
      if (reqMarkFailed) await reqMarkFailed();
      return { success: false, message: 'Currency mismatch.' };
    }

    if (validationResponse.store_id && env.SSLC.STORE_ID && validationResponse.store_id !== env.SSLC.STORE_ID) {
      if (reqMarkFailed) await reqMarkFailed();
      return { success: false, message: 'Gateway store mismatch.' };
    }

    if (order.paymentStatus === 'ESCROWED') {
      return { success: true, message: 'Payment already processed for this order.' };
    }

    return this.settleOrderEscrowTransaction({
      orderId: order._id,
      tranId: sslTranId,
      valId: val_id,
      historyNote: `Payment verified via SSLCommerz (val_id: ${val_id}). Funds escrowed.`,
      depositDescription: `SSLCommerz payment received for order #${order._id} (TXN: ${sslTranId})`,
      reqMarkFailed,
    });
  }

  /**
   * Settles a sandbox demo gateway checkout for an order after HMAC token verification.
   */
  static async settleDemoOrderPayment({ orderId, tranId, buyerId, amount, methodLabel = 'Sandbox Demo' }) {
    if (!mongoose.isValidObjectId(orderId) || typeof tranId !== 'string' || !tranId.trim()) {
      return { success: false, message: 'Invalid demo order session.' };
    }

    const order = await Order.findById(orderId);
    if (!order) {
      return { success: false, message: 'Order not found.' };
    }
    if (order.buyer.toString() !== String(buyerId)) {
      return { success: false, message: 'Order ownership mismatch.' };
    }
    if (order.paymentStatus === 'ESCROWED') {
      return { success: true, alreadyProcessed: true, message: 'Payment already processed for this order.' };
    }
    if (order.paymentStatus !== 'PENDING' || order.escrowStatus !== 'PENDING_PAYMENT') {
      return { success: false, message: 'Order payment is no longer pending.' };
    }
    if ((order.sslcommerz?.tran_id || '').trim() !== tranId.trim()) {
      return { success: false, message: 'Superseded payment session.' };
    }
    if (Math.abs(order.totalAmount - Number(amount)) > 0.01) {
      return { success: false, message: 'Order amount mismatch.' };
    }

    const demoValId = `DEMO_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`;
    return this.settleOrderEscrowTransaction({
      orderId: order._id,
      tranId: tranId.trim(),
      valId: demoValId,
      historyNote: `Demo gateway payment authorized (${methodLabel}, val_id: ${demoValId}). Funds escrowed.`,
      depositDescription: `Demo gateway payment (${methodLabel}) for order #${order._id} (TXN: ${tranId.trim()})`,
    });
  }

  /**
   * Shared MongoDB ACID transaction transitioning a PENDING order into LOCKED escrow.
   */
  static async settleOrderEscrowTransaction({
    orderId,
    tranId,
    valId,
    historyNote,
    depositDescription,
    reqMarkFailed,
  }) {
    try {
      const outcome = await runWithTransactionRetry(async (session) => {
        const sessionOrder = await Order.findById(orderId).session(session);
        if (!sessionOrder) {
          throw new Error(`Order ${orderId} disappeared during transaction.`);
        }

        if (sessionOrder.paymentStatus !== 'PENDING') {
          await session.abortTransaction();
          return { alreadyProcessed: true, orderId: sessionOrder._id };
        }

        sessionOrder.transitionEscrow('LOCKED', { _id: null, role: 'system' }, historyNote);

        sessionOrder.paymentStatus = 'ESCROWED';
        sessionOrder.sslcommerz = {
          tran_id: tranId,
          val_id: valId,
          paidAt: new Date(),
        };

        await sessionOrder.save({ session });

        // Step 1: Record deposit into buyer wallet
        await Transaction.record(session, {
          userId: sessionOrder.buyer,
          type: 'DEPOSIT',
          amount: sessionOrder.totalAmount,
          walletField: 'balance',
          operation: 'increment',
          orderId: sessionOrder._id,
          initiatedBy: sessionOrder.buyer,
          description: depositDescription,
        });

        // Step 2: Lock funds from balance into escrow
        await Transaction.record(session, {
          userId: sessionOrder.buyer,
          type: 'ORDER_LOCK',
          amount: sessionOrder.totalAmount,
          walletField: 'balance',
          operation: 'decrement',
          orderId: sessionOrder._id,
          initiatedBy: sessionOrder.buyer,
          description: `Funds locked in escrow for order #${sessionOrder._id}`,
        });

        await Transaction.record(session, {
          userId: sessionOrder.buyer,
          type: 'ORDER_LOCK',
          amount: sessionOrder.totalAmount,
          walletField: 'escrowBalance',
          operation: 'increment',
          orderId: sessionOrder._id,
          initiatedBy: sessionOrder.buyer,
          description: `Escrow hold placed for order #${sessionOrder._id}`,
        });

        return { alreadyProcessed: false, orderId: sessionOrder._id };
      });

      if (outcome.alreadyProcessed) {
        return { success: true, message: 'Payment already processed (concurrent).' };
      }

      // Async email
      Order.findById(outcome.orderId)
        .populate('buyer', 'name email')
        .populate('items.product', 'title')
        .then((populated) => {
          if (populated?.buyer?.email) {
            const orderUrl = `${getTrustedPrimaryClientUrl()}/orders/${outcome.orderId}`;
            sendOrderConfirmationEmail(populated.buyer.email, populated.buyer.name, populated, orderUrl).catch(
              (err) => console.error('[PaymentService] Email send error:', err)
            );
          }
        })
        .catch((err) => console.error('[PaymentService] Populate order error:', err));

      return { success: true, message: 'Payment verified and funds escrowed.' };
    } catch (txErr) {
      if (reqMarkFailed) await reqMarkFailed();
      throw ApiError.internal(`Payment processing failed: ${txErr.message}`);
    }
  }
}

module.exports = PaymentService;
