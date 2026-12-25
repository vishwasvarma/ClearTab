import mongoose from 'mongoose';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

const splitSchema = new mongoose.Schema(
  {
    email: {
      type: String,
      required: [true, 'Split email is required'],
      lowercase: true,
      trim: true,
      match: [EMAIL_REGEX, 'Please provide a valid split email'],
    },
    amount: {
      type: Number,
      required: [true, 'Split amount is required'],
      min: [0, 'Split amount cannot be negative'],
    },
  },
  { _id: false }
);

const expenseSchema = new mongoose.Schema(
  {
    groupId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Group',
      required: true,
      index: true,
    },
    title: {
      type: String,
      required: [true, 'Expense title is required'],
      trim: true,
      minlength: [2, 'Title must be at least 2 characters'],
      maxlength: [80, 'Title cannot exceed 80 characters'],
    },
    amount: {
      type: Number,
      required: [true, 'Amount is required'],
      min: [0.01, 'Amount must be at least 0.01'],
    },
    paidByEmail: {
      type: String,
      required: [true, 'Payer email is required'],
      lowercase: true,
      trim: true,
      match: [EMAIL_REGEX, 'Please provide a valid payer email'],
    },
    splitType: {
      type: String,
      enum: ['equal', 'custom'],
      required: true,
    },
    splits: {
      type: [splitSchema],
      default: [],
    },
    category: {
      type: String,
      enum: ['Food', 'Travel', 'Stay', 'Utilities', 'Other', 'Settlement'],
      default: 'Other',
    },
    // Settlements move money between members and are excluded from total spend.
    isSettlement: {
      type: Boolean,
      default: false,
    },
    createdBy: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    date: {
      type: Date,
      default: Date.now,
    },
  },
  {
    timestamps: true,
    toJSON: {
      transform: (_doc, ret) => {
        delete ret.__v;
        return ret;
      },
    },
  }
);

export default mongoose.model('Expense', expenseSchema);
