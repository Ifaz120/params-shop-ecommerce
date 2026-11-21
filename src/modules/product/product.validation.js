import { z } from 'zod';
import { objectId } from '../../utils/zodHelpers.js';
import { PRODUCT_SORT_OPTIONS } from './product.constant.js';

// No "slug", "finalPrice" or "ratings": the server controls those.
const productBody = z.object({
  name: z.string().trim().min(2).max(120),
  description: z.string().trim().min(10).max(5000),
  price: z.number().nonnegative(),
  discountPrice: z.number().nonnegative().nullable().optional(), // null on update = remove discount
  category: objectId,
  brand: z.string().trim().max(60).optional(),
  images: z.array(z.url()).max(10).optional(), // plain URLs for now; upload service decided later
  stock: z.number().int().nonnegative(),
  sku: z.string().trim().max(60).optional(),
  tags: z.array(z.string().trim().toLowerCase()).max(20).optional(),
  isFeatured: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

// Early, friendly check when both prices are in the same request.
// (When only one is sent on update, the model's pre-validate hook compares with the saved value.)
const noDiscountAbovePrice = (b) => b.discountPrice == null || b.price === undefined || b.discountPrice <= b.price;
const discountRule = { error: 'Discount price cannot be higher than price', path: ['discountPrice'] };

const idParams = z.object({ id: objectId });

// Query strings are always text ("?page=2" -> "2"), so z.coerce turns them into numbers.
// Unknown/invalid values -> 400 instead of being silently ignored.
const booleanString = z.enum(['true', 'false']);
const listQuery = z.object({
  search: z.string().trim().max(100).optional(),
  category: z.string().trim().optional(), // category SLUG (includes its sub-categories)
  brand: z.string().trim().optional(), // comma-separated: "nike,adidas"
  minPrice: z.coerce.number().nonnegative().optional(),
  maxPrice: z.coerce.number().nonnegative().optional(),
  inStock: booleanString.optional(),
  featured: booleanString.optional(),
  sort: z.enum(Object.keys(PRODUCT_SORT_OPTIONS)).optional(),
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
});

export const getProductsSchema = z.object({ query: listQuery });

export const createProductSchema = z.object({
  body: productBody.refine(noDiscountAbovePrice, discountRule),
});

export const updateProductSchema = z.object({
  body: productBody.partial().refine(noDiscountAbovePrice, discountRule),
  params: idParams,
});

export const deleteProductSchema = z.object({ params: idParams });

export const ProductValidations = {
  getProductsSchema,
  createProductSchema,
  updateProductSchema,
  deleteProductSchema,
};
