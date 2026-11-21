import { z } from 'zod';

// Validates a MongoDB ObjectId string (24 hex chars).
export const objectId = z.string().regex(/^[0-9a-fA-F]{24}$/, 'Invalid ID');
