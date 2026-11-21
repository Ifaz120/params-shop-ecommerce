import { z } from 'zod';
import { objectId } from '../../utils/zodHelpers.js';

const productBody = z.object({
  name: z.string().trim().min(2),
  description: z.string().trim().min(10),
  price: z.number().nonnegative(),
  discountPrice: z.number().nonnegative().optional(),
  category: objectId,
  brand: z.string().trim().optional(),
  images: z.array(z.url()).optional(),
  stock: z.number().int().nonnegative(),
  sku: z.string().trim().optional(),
  tags: z.array(z.string().trim()).optional(),
  isFeatured: z.boolean().optional(),
  isActive: z.boolean().optional(),
});

const noDiscountAbovePrice = (b) =>
  b.discountPrice === undefined || b.price === undefined || b.discountPrice <= b.price;

export const createProductSchema = z.object({
  body: productBody.refine(noDiscountAbovePrice, {
    message: 'Discount price cannot be higher than price',
    path: ['discountPrice'],
  }),
});

export const updateProductSchema = z.object({
  body: productBody.partial().refine(noDiscountAbovePrice, {
    message: 'Discount price cannot be higher than price',
    path: ['discountPrice'],
  }),
});

export const ProductValidations = { createProductSchema, updateProductSchema };
