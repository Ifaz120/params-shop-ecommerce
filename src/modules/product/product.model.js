import { Schema, model } from 'mongoose';

const productSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    description: { type: String, required: true },
    price: { type: Number, required: true, min: 0 },
    discountPrice: { type: Number, min: 0 }, // optional sale price
    // The price the customer actually pays (discountPrice if set, else price).
    // Computed automatically below; stored so we can filter & sort by it in the database.
    finalPrice: { type: Number, min: 0 },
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

// Runs before every save() (create + our updates). Mongoose 9: no `next`, just return/throw.
productSchema.pre('validate', function () {
  if (this.discountPrice === null) this.discountPrice = undefined; // null = "remove the discount"
  if (this.discountPrice !== undefined && this.discountPrice > this.price) {
    this.invalidate('discountPrice', 'Discount price cannot be higher than price');
  }
  this.finalPrice = this.discountPrice ?? this.price;
});

// Indexes for the queries we'll run most often.
productSchema.index({ category: 1, finalPrice: 1 }); // filter by category + sort by price
productSchema.index({ createdAt: -1 }); // "newest first" (default sort)

export const Product = model('Product', productSchema);
