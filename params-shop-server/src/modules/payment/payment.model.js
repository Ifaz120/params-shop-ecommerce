import { Schema, model } from 'mongoose';

// One record per payment attempt, so we keep a history (failed tries, refunds, etc.).
const paymentSchema = new Schema(
  {
    order: { type: Schema.Types.ObjectId, ref: 'Order', required: true },
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    amount: { type: Number, required: true, min: 0 },
    currency: { type: String, default: 'BDT', uppercase: true }, // copied from the order
    provider: { type: String, required: true }, // e.g. 'stripe', 'sslcommerz', 'cod'
    transactionId: { type: String, unique: true, sparse: true }, // ID from the payment gateway
    status: {
      type: String,
      enum: ['pending', 'succeeded', 'failed', 'refunded'],
      default: 'pending',
    },
    gatewayResponse: { type: Schema.Types.Mixed }, // raw response, useful for debugging
  },
  { timestamps: true },
);

export const Payment = model('Payment', paymentSchema);
