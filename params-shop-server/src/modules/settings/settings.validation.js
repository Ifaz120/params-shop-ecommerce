import { z } from 'zod';
import { clearable, taka } from '../../utils/zodHelpers.js';

// Loose on purpose: store hotlines can look like 01XXXXXXXXX, +8801XXXXXXXXX or 09678-123456.
const storePhone = z
  .string()
  .trim()
  .regex(/^\+?[0-9][0-9 -]{5,18}$/, 'Invalid phone number');

// Every field is optional: the admin sends only what they changed.
// Unknown fields (e.g. "key") are stripped by Zod, so they can never reach the database.
export const updateSettingsSchema = z.object({
  body: z.object({
    storeName: z.string().trim().min(2, 'Store name must be at least 2 characters').max(60).optional(),
    logo: clearable(z.url('Logo must be a URL')),

    contact: z
      .object({
        phone: clearable(storePhone),
        email: clearable(z.email('Invalid email')),
        address: clearable(z.string().trim().max(200)),
      })
      .optional(),

    socialLinks: z
      .object({
        facebook: clearable(z.url('Must be a URL')),
        instagram: clearable(z.url('Must be a URL')),
        youtube: clearable(z.url('Must be a URL')),
        tiktok: clearable(z.url('Must be a URL')),
      })
      .optional(),

    currency: z
      .object({
        code: z
          .string()
          .trim()
          .toUpperCase()
          .regex(/^[A-Z]{3}$/, 'Currency code must be 3 letters, e.g. BDT')
          .optional(),
        symbol: z.string().trim().min(1).max(5).optional(),
      })
      .optional(),

    shipping: z
      .object({
        insideDhakaFee: taka.optional(),
        outsideDhakaFee: taka.optional(),
        freeShippingThreshold: taka.nullable().optional(), // null = no free shipping
      })
      .optional(),

    orderNumberPrefix: z
      .string()
      .trim()
      .toUpperCase()
      .regex(/^[A-Z0-9]{1,6}$/, 'Prefix must be 1–6 letters or digits, e.g. PS')
      .optional(),

    lowStockThreshold: z.number().int('Must be a whole number').min(0).optional(),
  }),
});

export const SettingsValidations = { updateSettingsSchema };
