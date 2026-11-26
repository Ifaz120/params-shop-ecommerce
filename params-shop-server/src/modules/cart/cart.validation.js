import { z } from 'zod';
import { objectId } from '../../utils/zodHelpers.js';
import { MAX_QUANTITY_PER_ITEM } from './cart.constant.js';

// Note: the client sends only ids + quantity. NEVER a price —
// prices are always read from the product's variant on the server.
const quantity = z.number().int().min(1).max(MAX_QUANTITY_PER_ITEM);

// A cart line is identified by its variant (variant ids are unique across the whole shop).
const variantParams = z.object({ variantId: objectId });

export const addToCartSchema = z.object({
  body: z.object({
    productId: objectId,
    variantId: objectId,
    quantity: quantity.default(1),
  }),
});

export const updateCartItemSchema = z.object({
  params: variantParams,
  body: z.object({ quantity }),
});

export const removeCartItemSchema = z.object({ params: variantParams });

export const CartValidations = { addToCartSchema, updateCartItemSchema, removeCartItemSchema };
