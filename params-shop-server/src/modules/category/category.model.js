import { Schema, model } from 'mongoose';

const categorySchema = new Schema(
  {
    name: { type: String, required: true, unique: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true }, // used in URLs: /categories/mens-shoes
    description: { type: String, trim: true },
    image: { type: String },
    parent: { type: Schema.Types.ObjectId, ref: 'Category', default: null }, // allows sub-categories
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true },
);

export const Category = model('Category', categorySchema);
