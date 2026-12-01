import { z } from 'zod';
import { ANALYTICS_PERIODS } from './dashboard.constant.js';

// Query values are always strings, so we allow exactly "7", "30" and "90".
const analytics = z.object({
  query: z.object({
    days: z
      .enum(ANALYTICS_PERIODS.map(String), { error: `days must be one of ${ANALYTICS_PERIODS.join(', ')}` })
      .optional(),
  }),
});

export const DashboardValidations = { analytics };
