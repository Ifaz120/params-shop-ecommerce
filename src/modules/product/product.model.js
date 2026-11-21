import { Schema, model } from 'mongoose';

const productSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    description: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    discountPrice: { type: Number, min: 0 }, // optional sale price
    category: { type: Schema.Types.ObjectId, ref: 'Category', required: true }, // reference, not embedded
    brand: { type: String, trim: true },
    images: { type: [String], default: [] },
    stock: { type: Number, required: true, min: 0, default: 0 },
    sku: { type: String, unique: true, sparse: true, trim: true }, // sparse: unique only when present
    tags: { type: [String], default: [] },
    ratings: {
      average: { type: Number, default: 0, min: 0, max: 5 },
      count: { type: Number, default: 0 },
    },
    isFeatured: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

// Indexes for the queries we'll run most often.
productSchema.index({ name: 'text', description: 'text', brand: 'text' }); // full-text search
productSchema.index({ category: 1, price: 1 }); // filter by category + sort by price

export const Product = model('Product', productSchema);
