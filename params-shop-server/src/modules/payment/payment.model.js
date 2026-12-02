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
    // The gateway's own id for the money movement. A refund is asked for with it (SSLCommerz: bank_tran_id).
    bankTransactionId: { type: String, default: null },
    riskLevel: { type: String, default: null }, // SSLCommerz: '0' = safe, '1' = flagged risky
    gatewayResponse: { type: Schema.Types.Mixed }, // a trimmed copy of the gateway's answer (no card details), useful for debugging
    // Filled in when the admin refunds. 'requesting' only lasts while we talk to the gateway (it also stops two clicks
    // from refunding twice); 'processing' = the gateway accepted it and the bank is returning the money.
    refund: {
      status: { type: String, enum: ['requesting', 'processing', 'refunded', 'failed'], default: null },
      refundRefId: { type: String, default: null }, // the gateway's id for the refund, used to ask how it is going
      amount: { type: Number, default: null },
      reason: { type: String, default: null },
      requestedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null },
      requestedAt: { type: Date, default: null },
      completedAt: { type: Date, default: null },
      error: { type: String, default: null }, // the gateway's reason when it said no (admin sees it)
    },
  },
  { timestamps: true },
);

export const Payment = model('Payment', paymentSchema);
