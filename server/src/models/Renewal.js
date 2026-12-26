const mongoose = require('mongoose');

const renewalSchema = new mongoose.Schema(
  {
    userId: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: true,
    },
    name: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    type: {
      type: String,
      required: true,
      enum: ['domain', 'ssl', 'subscription'],
    },
    provider: {
      type: String,
      required: true,
      trim: true,
      maxlength: 120,
    },
    identifier: {
      type: String,
      trim: true,
      maxlength: 255,
      default: '',
    },
    renewalDate: {
      type: Date,
      required: true,
    },
    cost: {
      amount: {
        type: Number,
        required: true,
        min: 0,
      },
      currency: {
        type: String,
        required: true,
        uppercase: true,
        trim: true,
        minlength: 3,
        maxlength: 3,
      },
    },
    status: {
      type: String,
      enum: ['active', 'renewed', 'cancelled'],
      default: 'active',
      required: true,
    },
    autoRenew: {
      type: Boolean,
      default: false,
      required: true,
    },
    notes: {
      type: String,
      trim: true,
      maxlength: 1000,
      default: '',
    },
  },
  { timestamps: true },
);

renewalSchema.index({ userId: 1, renewalDate: 1 });

module.exports = mongoose.models.Renewal || mongoose.model('Renewal', renewalSchema);
