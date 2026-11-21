import { z } from 'zod';
import { ORDER_STATUS, PAYMENT_METHOD } from './order.constant.js';

// Note: the client does NOT send items or prices — the server reads them from the cart and DB,
// otherwise anyone could send { price: 1 } and buy a laptop for $1.
export const createOrderSchema = z.object({
  body: z.object({
    shippingAddress: z.object({
      fullName: z.string().trim().min(1),
      phone: z.string().trim().min(6),
      addressLine: z.string().trim().min(1),
      city: z.string().trim().min(1),
      postalCode: z.string().trim().optional(),
      country: z.string().trim().min(1),
    }),
    paymentMethod: z.enum(PAYMENT_METHOD),
  }),
});

export const updateOrderStatusSchema = z.object({
  body: z.object({ status: z.enum(ORDER_STATUS) }),
});

export const OrderValidations = { createOrderSchema, updateOrderStatusSchema };
