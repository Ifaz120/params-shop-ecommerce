import { z } from 'zod';
import { objectId } from '../../utils/zodHelpers.js';

export const addToCartSchema = z.object({
  body: z.object({
    productId: objectId,
    quantity: z.number().int().min(1).default(1),
  }),
});

export const updateCartItemSchema = z.object({
  params: z.object({ productId: objectId }),
  body: z.object({ quantity: z.number().int().min(1) }),
});

export const CartValidations = { addToCartSchema, updateCartItemSchema };
