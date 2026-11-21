import { z } from 'zod';
import { objectId } from '../../utils/zodHelpers.js';

export const initiatePaymentSchema = z.object({
  body: z.object({ orderId: objectId }),
});

export const PaymentValidations = { initiatePaymentSchema };
