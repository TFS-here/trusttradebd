const crypto = require('crypto');
const https = require('https');
const mongoose = require('mongoose');
const User = require('../models/User.model');
const Transaction = require('../models/Transaction.model');
const WalletDeposit = require('../models/WalletDeposit.model');
const ApiError = require('../utils/apiError');
const SSLCommerzPayment = require('sslcommerz-lts');
const env = require('../config/env');
const { resolveSafeApiCallbackUrl, getTrustedPrimaryClientUrl } = require('../utils/urlSecurity');
const {
  formatCustomerName,
  formatCustomerEmail,
  formatCustomerPhone,
  extractSafeGatewayReason,
} = require('../utils/sslcommerzHelpers');
const { initSslcommerzOrDemo } = require('../utils/demoPaymentGateway');
const { runWithTransactionRetry } = require('../utils/runWithTransactionRetry');
const PaymentService = require('../services/payment.service');

const TRAN_ID_REGEX = /^[A-Za-z0-9_-]{8,80}$/;

const querySSLCommerzByTranIdGet = (tranId, storeId, storePasswd, isLive) =>
  new Promise((resolve, reject) => {
    const baseUrl = isLive
      ? 'https://securepay.sslcommerz.com/validator/api/merchantTransIDvalidationAPI.php'
      : 'https://sandbox.sslcommerz.com/validator/api/merchantTransIDvalidationAPI.php';
    const params = new URLSearchParams({
      tran_id: tranId,
      store_id: storeId,
      store_passwd: storePasswd,
      v: '1',
      format: 'json',
    });

    const req = https.get(`${baseUrl}?${params.toString()}`, { timeout: 15000 }, (res) => {
      let body = '';
      res.on('data', (chunk) => {
        body += chunk;
      });
      res.on('end', () => {
        try {
          resolve(JSON.parse(body));
        } catch (err) {
          reject(new Error(`Invalid JSON from SSLCommerz tran_id validator: ${err.message}`));
        }
      });
    });

    req.on('error', reject);
    req.on('timeout', () => {
      req.destroy();
      reject(new Error('SSLCommerz tran_id validation request timed out (15s).'));
    });
  });

/**
 * GET /api/wallet/balance
 * Returns the authenticated user's wallet state.
 */
const getBalance = async (req, res, next) => {
  try {
    const user = await User.findById(req.user._id).select('wallet name email');
    if (!user) return next(ApiError.notFound('User'));

    const available = parseFloat((user.wallet.balance ?? 0).toFixed(2));

    return res.status(200).json({
      status: 'success',
      data: {
        wallet: {
          balance: user.wallet.balance,
          escrowBalance: user.wallet.escrowBalance,
          availableBalance: available,
        },
      },
    });
  } catch (err) {
    next(err);
  }
};

/**
 * POST /api/wallet/deposit
 * Initiates an SSLCommerz payment session for depositing funds.
 *
 * Max deposit: ৳100,000 per transaction.
 */
const deposit = async (req, res, next) => {
  try {
    const { amount, callbackBaseUrl } = req.body;
    const effectiveApiUrl = resolveSafeApiCallbackUrl(callbackBaseUrl);

    if (typeof amount !== 'number' && typeof amount !== 'string') {
      return next(ApiError.badRequest('Amount must be a positive number.'));
    }

    const parsed = parseFloat(amount);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      return next(ApiError.badRequest('Amount must be a positive number.'));
    }

    if (parsed > 100_000) {
      return next(ApiError.badRequest('Maximum single deposit is ৳1,00,000.'));
    }

    const rounded = parseFloat(parsed.toFixed(2));
    const tran_id = `TTW_${Date.now()}_${crypto.randomBytes(6).toString('hex')}`;

    const depositDoc = await WalletDeposit.create({
      tran_id,
      user: req.user._id,
      amount: rounded,
      currency: 'BDT',
      status: 'PENDING',
    });

    const data = {
      total_amount: rounded,
      currency: 'BDT',
      tran_id: tran_id,
      success_url: `${effectiveApiUrl}/api/wallet/deposit/success`,
      fail_url: `${effectiveApiUrl}/api/wallet/deposit/fail`,
      cancel_url: `${effectiveApiUrl}/api/wallet/deposit/cancel`,
      ipn_url: `${effectiveApiUrl}/api/wallet/deposit/ipn`,
      shipping_method: 'No',
      product_name: 'Wallet Deposit',
      product_category: 'Finance',
      product_profile: 'general',
      cus_name: formatCustomerName(req.user.name, 'User'),
      cus_email: formatCustomerEmail(req.user.email, 'user@example.com'),
      cus_add1: 'Dhaka',
      cus_add2: 'Dhaka',
      cus_city: 'Dhaka',
      cus_state: 'Dhaka',
      cus_postcode: '1000',
      cus_country: 'Bangladesh',
      cus_phone: formatCustomerPhone(req.user.phone, '01700000000'),
      cus_fax: '01700000000',
      ship_name: formatCustomerName(req.user.name, 'User'),
      ship_add1: 'Dhaka',
      ship_add2: 'Dhaka',
      ship_city: 'Dhaka',
      ship_state: 'Dhaka',
      ship_postcode: '1000',
      ship_country: 'Bangladesh',
      value_a: req.user._id.toString(),
      value_b: rounded.toString(),
    };

    const storeId = env.SSLC.STORE_ID;
    const storePasswd = env.SSLC.STORE_PASSWD;
    const isLive = !env.SSLC.IS_SANDBOX;
    const sslcz = new SSLCommerzPayment(storeId, storePasswd, isLive);

    try {
      const initResult = await initSslcommerzOrDemo({
        sslcz,
        sslData: data,
        effectiveApiUrl,
        demoContext: {
          kind: 'wallet',
          tran_id,
          userId: req.user._id.toString(),
          amount: rounded,
          title: 'Wallet Deposit',
          customerName: req.user.name,
        },
      });
      if (initResult?.GatewayPageURL) {
        return res.status(200).json({
          status: 'success',
          data: {
            GatewayPageURL: initResult.GatewayPageURL,
            tran_id,
            demoMode: initResult.isDemoGateway,
          },
        });
      }
      const apiResponse = initResult?.apiResponse;
      console.error('[Wallet] SSLCommerz init failed:', {
        status: apiResponse?.status,
        failedreason: apiResponse?.failedreason,
        message: apiResponse?.message,
        storeConfigured: Boolean(storeId && storePasswd),
        isSandbox: env.SSLC.IS_SANDBOX,
        callbackBase: effectiveApiUrl,
      });
      depositDoc.status = 'FAILED';
      await depositDoc.save();
      if (!storeId || !storePasswd) {
        return next(
          ApiError.internal('SSLCommerz payment gateway is not configured on the server (missing store credentials).')
        );
      }
      const gatewayReason = extractSafeGatewayReason(apiResponse, storeId, storePasswd);
      return next(
        ApiError.internal(
          gatewayReason
            ? `Failed to generate payment gateway URL: ${gatewayReason}`
            : 'Failed to generate payment gateway URL. Please verify SSLCommerz credentials and sandbox setting.'
        )
      );
    } catch (err) {
      depositDoc.status = 'FAILED';
      await depositDoc.save().catch(() => {});
      console.error('SSLCommerz Init Error:', err);
      return next(ApiError.internal('Payment gateway initialization failed.'));
    }
  } catch (err) {
    next(err);
  }
};

/**
 * Atomically settles a PENDING WalletDeposit inside a MongoDB ACID transaction.
 */
const settleWalletDepositTransaction = ({ depositId, valId, descriptionSuffix = '' }) =>
  runWithTransactionRetry(async (session) => {
    const claimed = await WalletDeposit.findOneAndUpdate(
      { _id: depositId, status: 'PENDING' },
      {
        $set: {
          status: 'COMPLETED',
          val_id: String(valId || ''),
          completedAt: new Date(),
        },
      },
      { new: true, session }
    );

    if (!claimed) {
      await session.abortTransaction();
      return { ok: true, alreadyProcessed: true };
    }

    await Transaction.record(session, {
      userId: claimed.user,
      type: 'DEPOSIT',
      amount: claimed.amount,
      walletField: 'balance',
      operation: 'increment',
      initiatedBy: claimed.user,
      description: `Wallet top-up of ৳${claimed.amount} (TXN: ${claimed.tran_id})${descriptionSuffix}`,
    });

    return { ok: true, alreadyProcessed: false, amount: claimed.amount };
  });

/**
 * Verifies an SSLCommerz wallet deposit against both the gateway and the
 * authoritative server-side WalletDeposit intent, then credits atomically.
 */
const verifyAndSettleDeposit = async ({ tran_id, val_id }) => {
  if (typeof tran_id !== 'string') {
    return { ok: false, reason: 'invalid_tran_id' };
  }

  const cleanTranId = tran_id.trim();
  if (!TRAN_ID_REGEX.test(cleanTranId)) {
    return { ok: false, reason: 'invalid_tran_id' };
  }

  const depositRecord = await WalletDeposit.findOne({ tran_id: cleanTranId });
  if (!depositRecord) {
    return { ok: false, reason: 'not_found' };
  }

  if (depositRecord.status === 'COMPLETED') {
    return { ok: true, alreadyProcessed: true };
  }

  if (depositRecord.status !== 'PENDING') {
    return { ok: false, reason: 'not_pending' };
  }

  const storeId = env.SSLC.STORE_ID;
  const storePasswd = env.SSLC.STORE_PASSWD;
  const isLive = !env.SSLC.IS_SANDBOX;
  const sslcz = new SSLCommerzPayment(storeId, storePasswd, isLive);
  const cleanValId = typeof val_id === 'string' ? val_id.trim() : '';

  let validationTimerId = null;
  let validationResponse = null;
  try {
    const queryTimeout = new Promise((_, reject) => {
      validationTimerId = setTimeout(() => {
        reject(new Error('SSLCommerz transactionQueryByTransactionId timed out (8s).'));
      }, 8000);
      if (typeof validationTimerId.unref === 'function') validationTimerId.unref();
    });
    validationResponse = await Promise.race([
      sslcz.transactionQueryByTransactionId({ tran_id: depositRecord.tran_id }),
      queryTimeout,
    ]);
  } catch (queryErr) {
    console.warn('[Wallet] SSLCommerz tran_id library query failed:', queryErr.message);
  } finally {
    if (validationTimerId) clearTimeout(validationTimerId);
  }

  // sslcommerz-lts's fetch.js hardcodes POST even on GET validator endpoints;
  // fall back to a clean HTTPS GET if the library call did not return element[].
  if (!Array.isArray(validationResponse?.element)) {
    try {
      validationResponse = await querySSLCommerzByTranIdGet(
        depositRecord.tran_id,
        storeId,
        storePasswd,
        isLive
      );
    } catch (fallbackErr) {
      console.error('[Wallet] SSLCommerz tran_id fallback GET failed:', fallbackErr.message);
    }
  }

  let elements = Array.isArray(validationResponse?.element)
    ? validationResponse.element
    : [];

  // Fallback to real-time validationserverAPI.php when val_id is present and tran_id query returned nothing.
  if (elements.length === 0 && cleanValId) {
    try {
      const valCheck = await PaymentService.verifyPaymentWithSSLCommerz(cleanValId);
      if (valCheck && typeof valCheck === 'object') {
        elements = [valCheck];
      }
    } catch (valErr) {
      console.error('[Wallet] SSLCommerz val_id validator fallback failed:', valErr.message);
    }
  }

  const matched = elements.find((el) => {
    if (!el || !['VALID', 'VALIDATED'].includes(el.status)) return false;
    if (el.tran_id && String(el.tran_id).trim() !== depositRecord.tran_id) return false;

    const gwAmount = parseFloat(el.amount);
    if (!Number.isFinite(gwAmount) || Math.abs(gwAmount - depositRecord.amount) > 0.01) {
      return false;
    }

    const gwCurrency = el.currency_type || el.currency;
    if (gwCurrency && String(gwCurrency).toUpperCase() !== depositRecord.currency) {
      return false;
    }

    if (el.store_id && storeId && el.store_id !== storeId) {
      return false;
    }

    if (cleanValId && el.val_id && String(el.val_id).trim() !== cleanValId) {
      return false;
    }

    return true;
  });

  if (!matched) {
    console.warn('[Wallet] SSLCommerz deposit validation did not match:', {
      tran_id: depositRecord.tran_id,
      elementCount: elements.length,
      hasValId: Boolean(cleanValId),
    });
    return { ok: false, reason: 'validation_failed' };
  }

  return settleWalletDepositTransaction({
    depositId: depositRecord._id,
    valId: matched.val_id || cleanValId || '',
  });
};

/**
 * Settles a sandbox demo wallet deposit after HMAC checkout token verification.
 */
const settleDemoWalletDeposit = async ({ tran_id, userId, amount, methodLabel = 'Sandbox Demo' }) => {
  const cleanTranId = typeof tran_id === 'string' ? tran_id.trim() : '';
  if (!TRAN_ID_REGEX.test(cleanTranId)) {
    return { ok: false, reason: 'invalid_tran_id' };
  }

  const depositRecord = await WalletDeposit.findOne({ tran_id: cleanTranId });
  if (!depositRecord) return { ok: false, reason: 'not_found' };
  if (depositRecord.user.toString() !== String(userId)) {
    return { ok: false, reason: 'user_mismatch' };
  }
  if (Math.abs(depositRecord.amount - Number(amount)) > 0.01) {
    return { ok: false, reason: 'amount_mismatch' };
  }
  if (depositRecord.status === 'COMPLETED') {
    return { ok: true, alreadyProcessed: true };
  }
  if (depositRecord.status !== 'PENDING') {
    return { ok: false, reason: 'not_pending' };
  }

  return settleWalletDepositTransaction({
    depositId: depositRecord._id,
    valId: `DEMO_${Date.now()}_${crypto.randomBytes(4).toString('hex')}`,
    descriptionSuffix: ` via ${methodLabel}`,
  });
};

/**
 * Marks a pending demo wallet deposit as FAILED without altering balances.
 */
const markDemoWalletDepositFailed = async ({ tran_id, userId }) => {
  const cleanTranId = typeof tran_id === 'string' ? tran_id.trim() : '';
  if (!TRAN_ID_REGEX.test(cleanTranId)) return false;

  await WalletDeposit.findOneAndUpdate(
    { tran_id: cleanTranId, user: userId, status: 'PENDING' },
    { $set: { status: 'FAILED' } }
  );
  return true;
};

/**
 * POST /api/wallet/deposit/success
 * Public callback from SSLCommerz. Validates transaction against server intent and updates wallet.
 */
const depositSuccess = async (req, res) => {
  const clientUrl = getTrustedPrimaryClientUrl();
  try {
    const result = await verifyAndSettleDeposit({
      tran_id: req.body?.tran_id,
      val_id: req.body?.val_id,
    });

    if (!result.ok) {
      console.warn('[Wallet] Deposit success verification rejected:', {
        reason: result.reason,
        tran_id: req.body?.tran_id,
        hasValId: Boolean(req.body?.val_id),
      });
      return res.redirect(`${clientUrl}/wallet?payment=failed`);
    }

    return res.redirect(`${clientUrl}/wallet?payment=success`);
  } catch (err) {
    console.error('Deposit Success Processing Error:', err);
    return res.redirect(`${clientUrl}/wallet?payment=failed`);
  }
};

/**
 * POST /api/wallet/deposit/ipn
 * Public IPN webhook from SSLCommerz for wallet deposits.
 */
const depositIpn = async (req, res) => {
  try {
    const result = await verifyAndSettleDeposit({
      tran_id: req.body?.tran_id,
      val_id: req.body?.val_id,
    });

    if (!result.ok) {
      if (req._markIdempotencyFailed) await req._markIdempotencyFailed();
      return res.status(200).json({
        status: 'fail',
        message: 'Deposit validation failed.',
      });
    }

    return res.status(200).json({
      status: 'success',
      message: result.alreadyProcessed
        ? 'Deposit already processed.'
        : 'Deposit verified and credited.',
    });
  } catch (err) {
    if (req._markIdempotencyFailed) await req._markIdempotencyFailed();
    console.error('Deposit IPN Processing Error:', err);
    return res.status(200).json({
      status: 'fail',
      message: 'Deposit processing error.',
    });
  }
};

/**
 * POST /api/wallet/deposit/fail
 */
const depositFail = (req, res) => {
  return res.redirect(`${getTrustedPrimaryClientUrl()}/wallet?payment=failed`);
};

/**
 * POST /api/wallet/deposit/cancel
 */
const depositCancel = (req, res) => {
  return res.redirect(`${getTrustedPrimaryClientUrl()}/wallet?payment=failed`);
};


/**
 * GET /api/wallet/transactions
 * Paginated transaction history for the authenticated user.
 */
const getTransactions = async (req, res, next) => {
  try {
    const page = Math.max(1, parseInt(req.query.page, 10) || 1);
    const limit = Math.min(50, parseInt(req.query.limit, 10) || 20);
    const skip = (page - 1) * limit;

    const filter = { user: req.user._id };

    // Optional filter by type
    if (typeof req.query.type === 'string' && req.query.type.trim()) {
      filter.type = req.query.type.trim().toUpperCase();
    }

    const [transactions, total] = await Promise.all([
      Transaction.find(filter)
        .sort({ createdAt: -1 })
        .skip(skip)
        .limit(limit)
        .populate('order', 'escrowStatus totalAmount items'),
      Transaction.countDocuments(filter),
    ]);

    return res.status(200).json({
      status: 'success',
      data: {
        transactions,
        pagination: {
          total, page, limit,
          pages: Math.ceil(total / limit),
          hasNext: page < Math.ceil(total / limit),
          hasPrev: page > 1,
        },
      },
    });
  } catch (err) {
    next(err);
  }
};


/**
 * POST /api/wallet/withdraw
 * Deducts funds from available balance (not escrow).
 * Max withdrawal: ৳100,000 per transaction.
 */
const withdraw = async (req, res, next) => {
  const session = await mongoose.startSession();
  session.startTransaction();
  try {
    const { amount } = req.body;

    if (typeof amount !== 'number' && typeof amount !== 'string') {
      await session.abortTransaction();
      return next(ApiError.badRequest('Amount must be a positive number.'));
    }

    const parsed = parseFloat(amount);
    if (!Number.isFinite(parsed) || parsed <= 0) {
      await session.abortTransaction();
      return next(ApiError.badRequest('Amount must be a positive number.'));
    }

    if (parsed > 100_000) {
      await session.abortTransaction();
      return next(ApiError.badRequest('Maximum single withdrawal is ৳1,00,000.'));
    }

    const rounded = parseFloat(parsed.toFixed(2));

    // Transaction.record checks balance and throws if insufficient
    const { updatedUser } = await Transaction.record(session, {
      userId:      req.user._id,
      type:        'WITHDRAWAL',
      amount:      rounded,
      walletField: 'balance',
      operation:   'decrement',
      initiatedBy: req.user._id,
      description: `Wallet withdrawal of ৳${rounded}`,
    });

    await session.commitTransaction();

    return res.status(200).json({
      status:  'success',
      message: `৳${rounded} withdrawn from your wallet.`,
      data: {
        wallet: {
          balance:          updatedUser.wallet.balance,
          escrowBalance:    updatedUser.wallet.escrowBalance,
          availableBalance: parseFloat((updatedUser.wallet.balance ?? 0).toFixed(2)),
        },
      },
    });
  } catch (err) {
    await session.abortTransaction();
    // Catch "Insufficient balance" thrown by Transaction.record
    if (err.message?.includes('Insufficient')) {
      return next(ApiError.badRequest(err.message));
    }
    next(err);
  } finally {
    session.endSession();
  }
};

module.exports = { 
  getBalance, 
  deposit, 
  depositSuccess, 
  depositIpn,
  depositFail, 
  depositCancel, 
  withdraw, 
  getTransactions,
  settleDemoWalletDeposit,
  markDemoWalletDepositFailed,
};
