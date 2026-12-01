import { Schema, model } from 'mongoose';
import { deliveryAddressFields } from '../../utils/deliveryAddress.js';
import { SHIPPING_ZONE } from '../../constants/bangladesh.js';
import { ORDER_STATUS, ORDER_STATUSES, PAYMENT_METHODS, PAYMENT_STATUS } from './order.constant.js';

// We COPY name/variant/price/image into the order (a "snapshot").
// If the product's price or name changes tomorrow, old orders must still show what the customer paid.
const orderItemSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    variant: { type: Schema.Types.ObjectId, required: true }, // _id inside product.variants
    name: { type: String, required: true },
    variantTitle: { type: String, required: true }, // "M / Black" or "Default"
    sku: { type: String, default: null },
    image: { type: String, default: null },
    price: { type: Number, required: true, min: 0 }, // whole taka per unit, AFTER discount = what was paid
    quantity: { type: Number, required: true, min: 1 },
  },
  { _id: false },
);

const deliveryAddressSchema = new Schema(deliveryAddressFields, { _id: false });

// One entry per status change, shown to the customer as a timeline.
const statusHistorySchema = new Schema(
  {
    status: { type: String, enum: ORDER_STATUSES, required: true },
    note: { type: String, trim: true, default: null }, // e.g. "Customer confirmed by phone"
    changedBy: { type: Schema.Types.ObjectId, ref: 'User', default: null }, // admin-only detail
    at: { type: Date, default: Date.now },
  },
  { _id: false },
);

const orderSchema = new Schema(
  {
    orderNumber: { type: String, required: true, unique: true }, // "PS-10001", what people say on the phone
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true },
    items: { type: [orderItemSchema], required: true },
    deliveryAddress: { type: deliveryAddressSchema, required: true },
    shippingZone: { type: String, enum: Object.values(SHIPPING_ZONE), required: true },

    // Whole taka. Currency copied from Store Settings at checkout.
    itemsPrice: { type: Number, required: true, min: 0 },
    shippingPrice: { type: Number, required: true, min: 0 },
    totalPrice: { type: Number, required: true, min: 0 },
    currency: { type: String, required: true },

    status: { type: String, enum: ORDER_STATUSES, default: ORDER_STATUS.pending },
    statusHistory: { type: [statusHistorySchema], default: [] },

    // Filled in by the admin (when shipping, or later).
    shipment: {
      courier: { type: String, trim: true, default: null }, // e.g. "Pathao", "Steadfast"
      trackingNumber: { type: String, trim: true, default: null },
    },

    paymentMethod: { type: String, enum: PAYMENT_METHODS, required: true },
    paymentStatus: { type: String, enum: PAYMENT_STATUS, default: 'unpaid' },
    paidAt: { type: Date, default: null },

    confirmedAt: { type: Date, default: null },
    shippedAt: { type: Date, default: null },
    deliveredAt: { type: Date, default: null },
    cancelledAt: { type: Date, default: null },
    returnedAt: { type: Date, default: null },
  },
  { timestamps: true },
);

orderSchema.index({ user: 1, createdAt: -1 }); // "my orders, newest first"
orderSchema.index({ status: 1, createdAt: -1 }); // admin: "all pending orders, newest first"
orderSchema.index({ createdAt: -1 }); // dashboard: "orders placed in this period"

export const Order = model('Order', orderSchema);
