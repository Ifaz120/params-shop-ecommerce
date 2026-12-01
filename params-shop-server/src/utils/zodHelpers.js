import { z } from 'zod';

// Validates a MongoDB ObjectId string (24 hex chars).
export const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID');

// Money is always whole taka: 70 is fine, 70.5 is not.
export const taka = z
  .number({ error: 'Must be a number' })
  .int('Must be a whole number of taka')
  .min(0, 'Cannot be negative');

// For optional fields that the admin may also CLEAR.
// Forms usually send "" for an empty input, so "" and null both mean "clear it".
export const clearable = (schema) =>
  z.preprocess((value) => (value === '' ? null : value), schema.nullable()).optional();

// The ids picked for a bulk action. Repeats are dropped.
export const idList = z
  .array(objectId)
  .min(1, 'Select at least one')
  .max(100, 'At most 100 at a time')
  .transform((ids) => [...new Set(ids)]);
