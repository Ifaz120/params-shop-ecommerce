import { z } from 'zod';
import { objectId } from '../../utils/zodHelpers.js';
import { MAX_QUANTITY_PER_ITEM } from './cart.constant.js';

// Note: the client sends only productId + quantity. NEVER a price —
// prices are always read from the Product collection on the server.
const quantity = z.number().int().min(1).max(MAX_QUANTITY_PER_ITEM);
const productParams = z.object({ productId: objectId });

export const addToCartSchema = z.object({
  body: z.object({
    productId: objectId,
    quantity: quantity.default(1),
  }),
});

export const updateCartItemSchema = z.object({
  params: productParams,
  body: z.object({ quantity }),
});

export const removeCartItemSchema = z.object({ params: productParams });

export const CartValidations = { addToCartSchema, updateCartItemSchema, removeCartItemSchema };
