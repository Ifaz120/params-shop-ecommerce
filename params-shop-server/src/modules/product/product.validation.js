import { z } from 'zod';
import { clearable, idList, objectId, taka } from '../../utils/zodHelpers.js';
import { MAX_OPTION_VALUES, MAX_OPTIONS, MAX_VARIANTS, PRODUCT_SORT_OPTIONS } from './product.constant.js';

// Zod checks the SHAPE of each request. Rules that connect options and variants
// (values must exist, no duplicate combinations...) live in the model's pre('validate') hook.

const optionValue = z.string().trim().min(1, 'Value cannot be empty').max(40);

const option = z.object({
  name: z.string().trim().min(1, 'Option name is required').max(30),
  values: z.array(optionValue).min(1, 'Add at least one value').max(MAX_OPTION_VALUES),
});
const options = z.array(option).max(MAX_OPTIONS, `At most ${MAX_OPTIONS} options`);

// SKUs are stored uppercase so "ts-001" and "TS-001" can't both exist.
const sku = clearable(z.string().trim().toUpperCase().max(60));

const variantFields = {
  values: z.array(optionValue).max(MAX_OPTIONS),
  sku,
  price: taka,
  discountPrice: taka.nullable().optional(), // null = remove the discount
  stock: z.number().int('Stock must be a whole number').min(0, 'Stock cannot be negative'),
  isActive: z.boolean().optional(),
};

// Friendly early check when both prices are in the same request.
// (When only one is sent, the model compares with the saved value.)
const noDiscountAbovePrice = (v) => v.discountPrice == null || v.price === undefined || v.discountPrice <= v.price;
const discountRule = { error: 'Discount price cannot be higher than price', path: ['discountPrice'] };

const newVariant = z
  .object({ ...variantFields, values: variantFields.values.default([]) })
  .refine(noDiscountAbovePrice, discountRule);
const variants = z.array(newVariant).min(1, 'Add at least one variant').max(MAX_VARIANTS);

// Product-level fields. No slug, minPrice, maxPrice or ratings: the server controls those.
const productFields = {
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(10).max(5000),
  category: objectId,
  brand: z.string().trim().max(60).optional(),
  images: z.array(z.url()).max(10).optional(), // plain URLs for now (Cloudinary later)
  optionImages: z
    .array(z.object({ option: z.string().trim().min(1), value: optionValue, image: z.url() }))
    .max(MAX_OPTIONS * MAX_OPTION_VALUES)
    .optional(),
  tags: z.array(z.string().trim().toLowerCase()).max(20).optional(),
  isFeatured: z.boolean().optional(),
  isActive: z.boolean().optional(),
};

const productId = z.object({ id: objectId });
const variantParams = z.object({ id: objectId, variantId: objectId });

// Query strings are always text ("?page=2" -> "2"), so z.coerce turns them into numbers.
// Unknown/invalid values -> 400 instead of being silently ignored.
const booleanString = z.enum(['true', 'false']);
const listQuery = z.object({
  search: z.string().trim().max(100).optional(),
  category: z.string().trim().optional(), // category SLUG (includes its sub-categories)
  brand: z.string().trim().optional(), // comma-separated: "nike,adidas"
  minPrice: z.coerce.number().int().nonnegative().optional(),
  maxPrice: z.coerce.number().int().nonnegative().optional(),
  inStock: booleanString.optional(),
  featured: booleanString.optional(),
  sort: z.enum(Object.keys(PRODUCT_SORT_OPTIONS)).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const getProductsSchema = z.object({ query: listQuery });

export const getProductByIdSchema = z.object({ params: productId });

// Create: the product with its options and ALL its variants in one go.
// No options?  options: []  and  variants: [{ price, stock }]  (one default variant).
export const createProductSchema = z.object({
  body: z.object({ ...productFields, options: options.default([]), variants }),
});

// Update product-level fields only. Options and variants have their own endpoints.
export const updateProductSchema = z.object({
  body: z.object(productFields).partial(),
  params: productId,
});

// Replace the options. Adding/removing VALUES: send just `options`.
// Changing the option NAMES (e.g. adding "Colour"): also send the new `variants`
// (only allowed while no variant has been ordered).
export const replaceOptionsSchema = z.object({
  body: z.object({ options, variants: variants.optional() }),
  params: productId,
});

export const bulkVisibilitySchema = z.object({ body: z.object({ ids: idList, isActive: z.boolean() }) });

export const addVariantSchema = z.object({ body: newVariant, params: productId });

export const updateVariantSchema = z.object({
  // expectedStock: send it with `stock` and the change is refused if the stock moved meanwhile.
  body: z
    .object({ ...variantFields, expectedStock: z.number().int().min(0) })
    .partial()
    .refine(noDiscountAbovePrice, discountRule),
  params: variantParams,
});

export const deleteVariantSchema = z.object({ params: variantParams });

export const deleteProductSchema = z.object({ params: productId });

export const ProductValidations = {
  getProductsSchema,
  getProductByIdSchema,
  createProductSchema,
  updateProductSchema,
  bulkVisibilitySchema,
  replaceOptionsSchema,
  addVariantSchema,
  updateVariantSchema,
  deleteVariantSchema,
  deleteProductSchema,
};
