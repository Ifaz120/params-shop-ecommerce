import { z } from 'zod';
import { USER_ROLES } from './user.constant.js';

const addressSchema = z.object({
  fullName: z.string().trim().min(1),
  phone: z.string().trim().min(6),
  addressLine: z.string().trim().min(1),
  city: z.string().trim().min(1),
  postalCode: z.string().trim().optional(),
  country: z.string().trim().min(1),
  isDefault: z.boolean().optional(),
});

// The logged-in user updates their own profile.
export const updateProfileSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).optional(),
    phone: z.string().trim().optional(),
    avatar: z.url().optional(),
  }),
});

export const addAddressSchema = z.object({ body: addressSchema });

// Admin changes a user's role / blocked status.
export const adminUpdateUserSchema = z.object({
  body: z.object({
    role: z.enum(USER_ROLES).optional(),
    isBlocked: z.boolean().optional(),
  }),
});

export const UserValidations = { updateProfileSchema, addAddressSchema, adminUpdateUserSchema };
