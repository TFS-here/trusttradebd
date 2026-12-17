const express = require('express');
const mongoose = require('mongoose');
const {
  placeOrder,
  createOrder,
  getOrders,
  getSellerAnalytics,
  getOrder,
  markShipped,
  confirmDelivery,
  cancelOrder,
  downloadReceipt,
} = require('../controllers/order.controller');
const { protect } = require('../middleware/auth.middleware');
const { roleGuard } = require('../middleware/role.middleware');
const { idempotencyGuard } = require('../middleware/idempotency.middleware');
const { validate } = require('../middleware/validate.middleware');

const router = express.Router();

// Order input validation schema
const validateOrderPayload = (body) => {
  if (!body.items || !Array.isArray(body.items) || body.items.length === 0) {
    return 'Order must contain at least one item.';
  }
  const seenIds = new Set();
  for (const item of body.items) {
    if (!item || typeof item.productId !== 'string' || !mongoose.isValidObjectId(item.productId)) {
      return 'Each order item must specify a valid productId.';
    }
    if (seenIds.has(item.productId)) {
      return 'Duplicate products in order items should be combined using quantity.';
    }
    seenIds.add(item.productId);
    const qty = Number(item.quantity);
    if (!Number.isInteger(qty) || qty < 1 || qty > 10) {
      return 'Item quantity must be an integer between 1 and 10.';
    }
  }
  if (!body.shippingAddress || typeof body.shippingAddress !== 'object') {
    return 'Shipping address is required.';
  }
  const { address, city, phone } = body.shippingAddress;
  if (
    typeof address !== 'string' ||
    !address.trim() ||
    address.trim().length > 300 ||
    typeof city !== 'string' ||
    !city.trim() ||
    city.trim().length > 100 ||
    typeof phone !== 'string' ||
    !phone.trim() ||
    phone.trim().length > 30
  ) {
    return 'Valid shipping address (address, city, phone) is required.';
  }
  return null;
};

// All order routes require authentication
router.use(protect);

// ── Buyer + Seller (shared) ───────────────────────────────────────
router.get('/', getOrders);
router.get('/seller/analytics', roleGuard('seller'), getSellerAnalytics);
router.get('/:id', getOrder);
router.get('/:id/receipt', downloadReceipt); // PDF download

// ── Buyer only ────────────────────────────────────────────────────
router.post('/', roleGuard('buyer'), idempotencyGuard('order-place'), validate(validateOrderPayload), placeOrder); // Wallet-funded
router.post('/create-for-payment', roleGuard('buyer'), idempotencyGuard('order-create-payment'), validate(validateOrderPayload), createOrder); // SSLCommerz-funded
router.patch('/:id/confirm-delivery', roleGuard('buyer'), idempotencyGuard('order-confirm-delivery'), confirmDelivery);
router.patch('/:id/cancel', roleGuard('buyer'), idempotencyGuard('order-cancel'), cancelOrder);

// ── Seller only ───────────────────────────────────────────────────
router.patch('/:id/ship', roleGuard('seller'), markShipped);

module.exports = router;
