import { Schema, model } from 'mongoose';

// A cart line = one VARIANT (e.g. "Classic Tee, M / Black") and how many.
// We keep `product` too: the variant lives inside the product document, so that's where we look it up.
// No prices here: they are always read live from the variant.
const cartItemSchema = new Schema(
  {
    product: { type: Schema.Types.ObjectId, ref: 'Product', required: true },
    variant: { type: Schema.Types.ObjectId, required: true }, // _id of an entry in product.variants
    quantity: { type: Number, required: true, min: 1, default: 1 },
  },
  { _id: false },
);

// One cart per user.
const cartSchema = new Schema(
  {
    user: { type: Schema.Types.ObjectId, ref: 'User', required: true, unique: true },
    items: { type: [cartItemSchema], default: [] },
  },
  { timestamps: true },
);

export const Cart = model('Cart', cartSchema);
