// The Delivery Address shape, shared by orders and the user's saved addresses,
// so a saved address can be sent to checkout as-is.
import { z } from 'zod';
import { BD_DISTRICTS } from '../constants/bangladesh.js';

// Mongoose fields (spread into a schema).
export const deliveryAddressFields = {
  fullName: { type: String, required: true, trim: true },
  phone: { type: String, required: true, trim: true }, // always stored as 01XXXXXXXXX
  district: { type: String, required: true, enum: BD_DISTRICTS },
  area: { type: String, required: true, trim: true }, // area / thana, free text
  addressLine: { type: String, required: true, trim: true }, // house, road, flat
  note: { type: String, trim: true, default: null }, // e.g. "near the mosque", for the courier
};

// Bangladeshi mobile number. Accepts "01712-345678", "+8801712345678", "8801712345678"
// and always returns the local form "01712345678".
export const bdPhone = z.preprocess(
  (value) =>
    typeof value === 'string' ? value.replace(/[\s-]/g, '').replace(/^\+?88(?=01)/, '') : value,
  z.string().regex(/^01[3-9]\d{8}$/, 'Enter a valid Bangladeshi mobile number, e.g. 01712345678'),
);

// Zod fields (spread into a z.object).
export const deliveryAddressZod = {
  fullName: z.string().trim().min(2, 'Name is required').max(100),
  phone: bdPhone,
  district: z.enum(BD_DISTRICTS, { error: 'Choose a district from the list' }),
  area: z.string().trim().min(2, 'Area / thana is required').max(60),
  addressLine: z.string().trim().min(3, 'Address is required').max(200),
  note: z
    .preprocess((v) => (v === '' ? null : v), z.string().trim().max(200).nullable())
    .optional(),
};
