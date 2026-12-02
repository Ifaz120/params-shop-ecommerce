import { z } from 'zod';
import { objectId } from '../../utils/zodHelpers.js';

export const initiatePaymentSchema = z.object({
  body: z.object({ orderId: objectId }),
});

const orderParams = z.object({ orderId: objectId });

export const refundSchema = z.object({
  params: orderParams,
  body: z.object({ reason: z.string().trim().min(2, { error: 'Reason is too short' }).max(300).optional() }).optional(),
});
export const orderPaymentsSchema = z.object({ params: orderParams });

export const PaymentValidations = { initiatePaymentSchema, refundSchema, orderPaymentsSchema };
