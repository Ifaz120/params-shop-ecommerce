import { z } from 'zod';
import { USER_ROLES } from './user.constant.js';
import { objectId } from '../../utils/zodHelpers.js';
import { bdPhone, deliveryAddressZod } from '../../utils/deliveryAddress.js';

const addressSchema = z.object({
  ...deliveryAddressZod,
  isDefault: z.boolean().optional(),
});

// The logged-in user updates their own profile.
// Only these 3 fields are allowed; Zod strips anything else (e.g. someone sending role: 'admin').
export const updateProfileSchema = z.object({
  body: z.object({
    name: z.string().trim().min(2).optional(),
    // "" removes the saved phone number.
    phone: z.union([z.literal('').transform(() => null), bdPhone]).optional(),
    avatar: z.url().optional(),
  }),
});

export const addAddressSchema = z.object({ body: addressSchema });

export const removeAddressSchema = z.object({
  params: z.object({ addressId: objectId }),
});

// Edit a saved address: send only the fields that change.
// isDefault can only be set to true (there is always exactly one default; pick another to move it).
export const updateAddressSchema = z.object({
  params: z.object({ addressId: objectId }),
  body: z
    .object({ ...deliveryAddressZod, isDefault: z.literal(true) })
    .partial()
    .refine((b) => Object.keys(b).length > 0, { message: 'Nothing to update' }),
});

export const getUserByIdSchema = z.object({ params: z.object({ id: objectId }) });

// Admin changes a user's role / blocked status.
export const adminUpdateUserSchema = z.object({
  params: z.object({ id: objectId }),
  body: z
    .object({
      role: z.enum(USER_ROLES).optional(),
      isBlocked: z.boolean().optional(),
    })
    .refine((b) => Object.keys(b).length > 0, { message: 'Nothing to update' }),
});

export const UserValidations = {
  updateProfileSchema,
  addAddressSchema,
  removeAddressSchema,
  updateAddressSchema,
  getUserByIdSchema,
  adminUpdateUserSchema,
};
