import { z } from 'zod';
import { idList, objectId } from '../../utils/zodHelpers.js';
import { deliveryAddressZod } from '../../utils/deliveryAddress.js';
import { ORDER_STATUSES, PAYMENT_METHODS, PAYMENT_STATUS } from './order.constant.js';

// Note: the client does NOT send items, prices or shipping fees — the server reads them from
// the cart, the variants and Store Settings. Otherwise anyone could send { price: 1 }.
export const createOrderSchema = z.object({
  body: z.object({
    deliveryAddress: z.object(deliveryAddressZod),
    paymentMethod: z.enum(PAYMENT_METHODS),
  }),
});

const idParams = z.object({ id: objectId });
const pagination = {
  page: z.coerce.number().int().min(1).optional(),
  limit: z.coerce.number().int().min(1).max(100).optional(),
};
const optionalNote = z
  .preprocess((v) => (v === '' ? undefined : v), z.string().trim().max(300))
  .optional();
const courierFields = {
  courier: z.string().trim().min(2).max(60).optional(),
  trackingNumber: z.string().trim().min(2).max(60).optional(),
};

export const getMyOrdersSchema = z.object({ query: z.object(pagination) });

export const getAllOrdersSchema = z.object({
  query: z.object({
    ...pagination,
    status: z.enum(ORDER_STATUSES).optional(),
    paymentStatus: z.enum(PAYMENT_STATUS).optional(),
    search: z.string().trim().max(50).optional(), // Order Number or customer phone
  }),
});

export const orderIdSchema = z.object({ params: idParams });

export const cancelMyOrderSchema = z.object({
  params: idParams,
  body: z.object({ reason: optionalNote }).optional(), // body may be empty
});

// Admin moves an order along. When marking it "shipped", courier details can come in the same request.
export const updateOrderStatusSchema = z.object({
  params: idParams,
  body: z.object({ status: z.enum(ORDER_STATUSES), note: optionalNote, ...courierFields }),
});

export const bulkConfirmSchema = z.object({ body: z.object({ ids: idList }) });

export const updateShipmentSchema = z.object({
  params: idParams,
  body: z
    .object(courierFields)
    .refine((b) => b.courier || b.trackingNumber, { error: 'Send a courier and/or tracking number' }),
});

export const OrderValidations = {
  createOrderSchema,
  getMyOrdersSchema,
  getAllOrdersSchema,
  orderIdSchema,
  cancelMyOrderSchema,
  updateOrderStatusSchema,
  bulkConfirmSchema,
  updateShipmentSchema,
};
