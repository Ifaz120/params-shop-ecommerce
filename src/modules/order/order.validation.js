import { z } from 'zod';
import { objectId } from '../../utils/zodHelpers.js';
import { ORDER_STATUS, PAYMENT_METHOD, PAYMENT_STATUS } from './order.constant.js';

// Note: the client does NOT send items or prices — the server reads them from the cart and DB,
// otherwise anyone could send { price: 1 } and buy a laptop for $1.
export const createOrderSchema = z.object({
  body: z.object({
    shippingAddress: z.object({
      fullName: z.string().trim().min(1).max(100),
      phone: z.string().trim().min(6).max(20),
      addressLine: z.string().trim().min(1).max(200),
      city: z.string().trim().min(1).max(60),
      postalCode: z.string().trim().max(20).optional(),
      country: z.string().trim().min(1).max(60),
    }),
    paymentMethod: z.enum(PAYMENT_METHOD),
  }),
});

const idParams = z.object({ id: objectId });
const pagination = {
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
};

export const getMyOrdersSchema = z.object({ query: z.object(pagination) });

export const getAllOrdersSchema = z.object({
  query: z.object({
    ...pagination,
    status: z.enum(ORDER_STATUS).optional(),
    paymentStatus: z.enum(PAYMENT_STATUS).optional(),
  }),
});

export const orderIdSchema = z.object({ params: idParams });

export const updateOrderStatusSchema = z.object({
  params: idParams,
  body: z.object({ status: z.enum(ORDER_STATUS) }),
});

export const OrderValidations = {
  createOrderSchema,
  getMyOrdersSchema,
  getAllOrdersSchema,
  orderIdSchema,
  updateOrderStatusSchema,
};
