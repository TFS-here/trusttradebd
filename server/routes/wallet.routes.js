const express = require('express');
const rateLimit = require('express-rate-limit');
const {
  getBalance,
  deposit,
  withdraw,
  getTransactions,
  depositSuccess,
  depositIpn,
  depositFail,
  depositCancel,
} = require('../controllers/wallet.controller');
const { protect } = require('../middleware/auth.middleware');
const { idempotencyGuard, idempotencyGuardByField } = require('../middleware/idempotency.middleware');

const router = express.Router();

const walletMutationLimiter = rateLimit({
  windowMs: 15 * 60 * 1000,
  max: 25,
  standardHeaders: true,
  legacyHeaders: false,
  keyGenerator: (req) => req.user?._id?.toString() || req.ip,
  message: {
    status: 'fail',
    message: 'Too many wallet operations. Please try again shortly.',
  },
});

// ── Public Routes (SSLCommerz IPN / Callbacks) ────────────────────
// These must be public as SSLCommerz sends POST requests directly.
router.post('/deposit/success', depositSuccess);
router.post('/deposit/ipn',     idempotencyGuardByField('wallet-deposit-ipn', 'tran_id'), depositIpn);
router.post('/deposit/fail',    depositFail);
router.post('/deposit/cancel',  depositCancel);

// ── Protected Routes ──────────────────────────────────────────────
router.use(protect);

router.get('/balance',       getBalance);
router.post('/deposit',      walletMutationLimiter, deposit);
router.post('/withdraw',     walletMutationLimiter, idempotencyGuard('wallet-withdraw'), withdraw);
router.get('/transactions',  getTransactions);

module.exports = router;
