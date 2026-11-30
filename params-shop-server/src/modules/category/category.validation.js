import { z } from 'zod';
import { clearable, objectId } from '../../utils/zodHelpers.js';

// Fields an admin can send. Note: NO "slug" — the server always generates it from the name,
// so it can never get out of sync or contain weird characters.
const categoryBody = z.object({
  name: z.string().trim().min(2, { error: 'Name must be at least 2 characters' }).max(60),
  description: z.string().trim().max(500).optional(),
  image: clearable(z.url()), // "" or null removes the picture
  parent: objectId.nullable().optional(), // null = top-level category
  isActive: z.boolean().optional(),
});

const idParams = z.object({ id: objectId });

export const createCategorySchema = z.object({ body: categoryBody });

export const updateCategorySchema = z.object({
  body: categoryBody.partial(), // every field optional on update
  params: idParams,
});

export const deleteCategorySchema = z.object({ params: idParams });

export const CategoryValidations = { createCategorySchema, updateCategorySchema, deleteCategorySchema };
