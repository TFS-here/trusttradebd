const mongoose = require('mongoose');

const walletDepositSchema = new mongoose.Schema(
  {
    tran_id: {
      type: String,
      required: [true, 'Transaction ID is required.'],
      unique: true,
      trim: true,
      index: true,
    },
    user: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'User reference is required.'],
      index: true,
    },
    amount: {
      type: Number,
      required: [true, 'Deposit amount is required.'],
      min: [0.01, 'Deposit amount must be positive.'],
    },
    currency: {
      type: String,
      default: 'BDT',
      uppercase: true,
      trim: true,
    },
    status: {
      type: String,
      enum: ['PENDING', 'COMPLETED', 'FAILED'],
      default: 'PENDING',
    },
    val_id: {
      type: String,
      default: '',
      trim: true,
    },
    completedAt: {
      type: Date,
    },
  },
  {
    timestamps: true,
  }
);

const WalletDeposit = mongoose.model('WalletDeposit', walletDepositSchema);
module.exports = WalletDeposit;
