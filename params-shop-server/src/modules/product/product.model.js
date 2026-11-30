import { Schema, model } from 'mongoose';
import { MAX_OPTIONS, MAX_VARIANTS } from './product.constant.js';

//
//   Product  = what customers browse (name, description, images, category).
//   Option   = a way the product varies, with its values:   { name: 'Size', values: ['S', 'M', 'L'] }
//   Variant  = one buyable combination with its own SKU, price and stock: values ['M', 'Black'].
//
// A product with NO options has exactly one "default" variant (values: []).
// Customers never buy a Product directly; they buy one of its Variants.

const optionSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    values: { type: [String], required: true },
  },
  { _id: false },
);

const variantSchema = new Schema(
  {
    // One value per option, in the SAME ORDER as product.options.
    // options [Size, Colour] + values ['M', 'Black']  ->  Size = M, Colour = Black.
    values: { type: [String], default: [] },
    sku: { type: String, trim: true, default: null }, // optional; unique across the whole shop when set
    price: { type: Number, required: true, min: 0 }, // whole taka
    discountPrice: { type: Number, min: 0, default: null }, // optional sale price
    finalPrice: { type: Number, min: 0 }, // what the customer pays; computed below
    stock: { type: Number, required: true, min: 0, default: 0 },
    isActive: { type: Boolean, default: true },
    // Set by checkout (never by the admin). Once true, this variant can't be deleted or have its
    // values changed, because orders point at it. Deactivate it instead.
    hasBeenOrdered: { type: Boolean, default: false },
  },
  { id: false, toJSON: { virtuals: true } },
);

// "M / Black" — handy for the cart, orders and admin lists. "Default" for products without options.
variantSchema.virtual('title').get(function () {
  return this.values.length ? this.values.join(' / ') : 'Default';
});

// "When the customer picks Colour = Black, show this picture." The picture is one of product.images.
const optionImageSchema = new Schema(
  {
    option: { type: String, required: true },
    value: { type: String, required: true },
    image: { type: String, required: true },
  },
  { _id: false },
);

const productSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    slug: { type: String, required: true, unique: true, lowercase: true },
    description: { type: String, required: true },
    category: { type: Schema.Types.ObjectId, ref: 'Category', required: true }, // reference, not embedded
    brand: { type: String, trim: true }, // a supershop sells other brands too
    images: { type: [String], default: [] }, // plain URLs for now (Cloudinary in a later step)
    optionImages: { type: [optionImageSchema], default: [] },
    tags: { type: [String], default: [] },

    options: { type: [optionSchema], default: [] },
    variants: { type: [variantSchema], default: [] },

    // Cheapest / most expensive ACTIVE variant (by finalPrice). Computed below and stored so the
    // database can filter and sort by price. null = no active variant (product can't be bought).
    minPrice: { type: Number, default: null },
    maxPrice: { type: Number, default: null },

    ratings: {
      average: { type: Number, default: 0, min: 0, max: 5 },
      count: { type: Number, default: 0 },
    },
    isFeatured: { type: Boolean, default: false },
    isActive: { type: Boolean, default: true },
  },
  { timestamps: true, id: false, toJSON: { virtuals: true } },
);

const lower = (text) => text.toLowerCase();
const hasDuplicates = (list) => new Set(list).size !== list.length;

// Runs before every save() (create + all our updates load -> change -> save()).
// This is THE place where the variant rules live, so no endpoint can skip them.
// Mongoose 9: no `next`, just return; problems are reported with this.invalidate(path, message).
productSchema.pre('validate', function () {
  const { options, variants } = this;

  // --- Options ---
  if (options.length > MAX_OPTIONS) this.invalidate('options', `A product can have at most ${MAX_OPTIONS} options`);
  if (hasDuplicates(options.map((o) => lower(o.name)))) this.invalidate('options', 'Option names must be different');
  options.forEach((option, i) => {
    if (!option.values.length) this.invalidate(`options.${i}.values`, `${option.name} needs at least one value`);
    if (hasDuplicates(option.values.map(lower))) {
      this.invalidate(`options.${i}.values`, `${option.name} has the same value twice`);
    }
  });

  // --- Variants ---
  if (!variants.length) this.invalidate('variants', 'A product needs at least one variant');
  if (variants.length > MAX_VARIANTS) this.invalidate('variants', `A product can have at most ${MAX_VARIANTS} variants`);

  variants.forEach((variant, i) => {
    // Each variant picks exactly one value from each option.
    if (variant.values.length !== options.length) {
      this.invalidate(
        `variants.${i}.values`,
        options.length
          ? `Each variant needs one value for each option (${options.map((o) => o.name).join(', ')})`
          : 'This product has no options, so its variant must not have values',
      );
    } else {
      variant.values.forEach((value, j) => {
        if (!options[j].values.includes(value)) {
          this.invalidate(`variants.${i}.values`, `"${value}" is not one of the ${options[j].name} values`);
        }
      });
    }

    if (variant.discountPrice !== null && variant.discountPrice !== undefined && variant.discountPrice > variant.price) {
      this.invalidate(`variants.${i}.discountPrice`, 'Discount price cannot be higher than price');
    }
    variant.finalPrice = variant.discountPrice ?? variant.price;
  });

  // The same combination twice ("M / Black" and "M / Black") would be ambiguous.
  if (hasDuplicates(variants.map((v) => v.values.map(lower).join('\u0000')))) {
    this.invalidate('variants', 'Two variants have the same option values');
  }
  // SKUs must be unique. Across products the unique index below checks it; inside one
  // product we must check ourselves (a unique index can't compare items of the same array).
  const skus = variants.map((v) => v.sku).filter(Boolean);
  if (hasDuplicates(skus.map(lower))) this.invalidate('variants', 'Two variants have the same SKU');

  // --- Pictures per option value ---
  const isReal = (link) =>
    this.images.includes(link.image) && options.some((o) => o.name === link.option && o.values.includes(link.value));
  if (this.isModified('optionImages')) {
    // The admin sent these links, so a wrong one is an error.
    this.optionImages.forEach((link, i) => {
      if (!isReal(link)) {
        this.invalidate(`optionImages.${i}`, `The picture for ${link.value} must use one of this product's pictures and options`);
      }
    });
    if (hasDuplicates(this.optionImages.map((l) => `${l.option}\u0000${l.value}`))) {
      this.invalidate('optionImages', 'Each choice can have only one picture');
    }
  } else if (this.optionImages.some((link) => !isReal(link))) {
    // A picture or value was removed some other way: drop the links that now point at nothing.
    this.optionImages = this.optionImages.filter(isReal);
  }

  // --- Price range of what can actually be bought ---
  const prices = variants.filter((v) => v.isActive).map((v) => v.finalPrice);
  this.minPrice = prices.length ? Math.min(...prices) : null;
  this.maxPrice = prices.length ? Math.max(...prices) : null;
});

// Indexes for the queries we run most often.
productSchema.index({ category: 1, minPrice: 1 }); // filter by category + sort by price
productSchema.index({ createdAt: -1 }); // "newest first" (default sort)
// Unique SKU across ALL products — only for variants that actually have one (null is skipped).
productSchema.index(
  { 'variants.sku': 1 },
  { unique: true, partialFilterExpression: { 'variants.sku': { $type: 'string' } } },
);

export const Product = model('Product', productSchema);
