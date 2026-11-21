import { z } from 'zod';
import { objectId } from '../../utils/zodHelpers.js';

const categoryBody = z.object({
  name: z.string().trim().min(2),
  description: z.string().trim().optional(),
  image: z.url().optional(),
  parent: objectId.nullable().optional(),
  isActive: z.boolean().optional(),
});

export const createCategorySchema = z.object({ body: categoryBody });
export const updateCategorySchema = z.object({ body: categoryBody.partial() });

export const CategoryValidations = { createCategorySchema, updateCategorySchema };
