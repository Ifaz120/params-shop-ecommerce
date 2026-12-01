import { z } from 'zod';
import { objectId } from '../../utils/zodHelpers.js';
import { INVENTORY_VIEWS, MAX_STOCK } from './inventory.constant.js';

const list = z.object({
  query: z.object({
    view: z.enum(INVENTORY_VIEWS).optional(),
    search: z.string().trim().max(100).optional(),
    page: z.coerce.number().int().min(1).optional(),
    limit: z.coerce.number().int().min(1).max(100).optional(),
  }),
});

const stock = z
  .number({ error: 'Must be a number' })
  .int('Stock must be a whole number')
  .min(0, 'Stock cannot be negative')
  .max(MAX_STOCK, 'That is more than this shop can hold');

// expectedStock = the number the admin was looking at when they typed the new one.
const setStock = z.object({
  body: z.object({ stock, expectedStock: z.number().int().min(0) }),
  params: z.object({ variantId: objectId }),
});

export const InventoryValidations = { list, setStock };
