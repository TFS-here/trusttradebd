const mongoose = require('mongoose');

/**
 * Transaction types:
 *
 *  DEPOSIT      — User tops up their wallet
 *  WITHDRAWAL   — User withdraws from wallet
 *  ORDER_LOCK   — Funds locked in escrow (buyer → escrow)
 *  ORDER_RELEASE— Funds released to seller (escrow → seller)
 *  REFUND       — Funds returned to buyer (escrow → buyer)
 *  FEE          — Platform fee deducted from seller on release
 */
const TRANSACTION_TYPES = [
  'DEPOSIT',
  'WITHDRAWAL',
  'ORDER_LOCK',
  'ORDER_RELEASE',
  'REFUND',
  'FEE',
];

const TRANSACTION_STATUSES = ['PENDING', 'COMPLETED', 'FAILED', 'REVERSED'];

const transactionSchema = new mongoose.Schema(
  {
    // ── Who ───────────────────────────────────────────────────────
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required.'],
    },

    // ── What ──────────────────────────────────────────────────────
    type: {
      type: String,
      required: [true, 'Transaction type is required.'],
      enum: {
        values: TRANSACTION_TYPES,
        message: `Type must be one of: ${TRANSACTION_TYPES.join(', ')}.`,
      },
    },

    amount: {
      type: Number,
      required: [true, 'Amount is required.'],
      min: [0.01, 'Amount must be positive.'],
    },

    // Wallet balance after this transaction (for reconciliation)
    balanceBefore: {
      type: Number,
      required: true,
    },

    balanceAfter: {
      type: Number,
      required: true,
    },

    // ── Why ───────────────────────────────────────────────────────
    status: {
      type: String,
      enum: TRANSACTION_STATUSES,
      default: 'COMPLETED',
    },

    description: {
      type: String,
      trim: true,
      maxlength: [300, 'Description too long.'],
      default: '',
    },

    // ── Reference ─────────────────────────────────────────────────
    // Link back to the order that triggered this transaction (if any)
    order: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Order',
      default: null,
    },

    // Links transactions that cancel each other (e.g. refund reverses a lock)
    relatedTransaction: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Transaction',
      default: null,
    },

    // ── Meta ──────────────────────────────────────────────────────
    initiatedBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User', // System, admin, or the user themselves
    },
  },
  {
    timestamps: true,
    toJSON: { virtuals: true },
  }
);

// ── Indexes ───────────────────────────────────────────────────────
transactionSchema.index({ user: 1, createdAt: -1 });
transactionSchema.index({ order: 1 });
transactionSchema.index({ type: 1 });
transactionSchema.index({ createdAt: -1 });

// ── Static: create a transaction and update user wallet atomically ─
/**
 * Records a wallet mutation + creates a transaction document.
 * Uses a Mongoose session to ensure atomicity.
 *
 * @param {Object} session   Mongoose session (caller must manage)
 * @param {Object} params
 * @param {string} params.userId
 * @param {string} params.type        TRANSACTION_TYPES member
 * @param {number} params.amount
 * @param {string} [params.description]
 * @param {string} [params.orderId]
 * @param {string} [params.initiatedBy]
 * @param {'balance'|'escrowBalance'} params.walletField
 * @param {'increment'|'decrement'} params.operation
 * @returns {Promise<Object>} { transaction, updatedUser }
 */
transactionSchema.statics.record = async function (
  session,
  {
    userId,
    type,
    amount,
    description = '',
    orderId = null,
    initiatedBy = null,
    walletField = 'balance',
    operation = 'increment',
  }
) {
  const User = mongoose.model('User');
  const cleanAmount = parseFloat(Number(amount).toFixed(2));
  if (!Number.isFinite(cleanAmount) || cleanAmount <= 0) {
    throw new Error('Transaction amount must be positive.');
  }

  const fieldPath = `wallet.${walletField}`;
  const delta = operation === 'increment' ? cleanAmount : -cleanAmount;
  const query = { _id: userId };
  if (operation === 'decrement') {
    query[fieldPath] = { $gte: cleanAmount };
  }

  const updatedUser = await User.findOneAndUpdate(
    query,
    { $inc: { [fieldPath]: delta } },
    { new: true, session }
  );

  if (!updatedUser) {
    const exists = await User.exists({ _id: userId }).session(session);
    if (!exists) {
      throw new Error(`User ${userId} not found for transaction.`);
    }
    const current = await User.findById(userId).select('wallet').session(session);
    const available = current?.wallet?.[walletField] ?? 0;
    throw new Error(`Insufficient ${walletField}: ${available} < ${cleanAmount}`);
  }

  const rawAfter = Number(updatedUser.wallet[walletField] ?? 0);
  const balanceAfter = parseFloat(rawAfter.toFixed(2));
  if (rawAfter !== balanceAfter) {
    updatedUser.wallet[walletField] = balanceAfter;
    await updatedUser.save({ session });
  }
  const balanceBefore = parseFloat((balanceAfter - delta).toFixed(2));

  const [tx] = await this.create(
    [
      {
        user: userId,
        type,
        amount: cleanAmount,
        balanceBefore,
        balanceAfter,
        description,
        order: orderId,
        initiatedBy: initiatedBy || userId,
        status: 'COMPLETED',
      },
    ],
    { session }
  );

  return { transaction: tx, updatedUser };
};

const Transaction = mongoose.model('Transaction', transactionSchema);
module.exports = Transaction;
