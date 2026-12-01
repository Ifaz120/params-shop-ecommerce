// ROUTE = maps URL + HTTP method -> [middlewares...] -> controller.
import { Router } from 'express';
import auth from '../../middlewares/auth.js';
import validateRequest from '../../middlewares/validateRequest.js';
import { USER_ROLE } from '../user/user.constant.js';
import { DashboardControllers } from './dashboard.controller.js';
import { DashboardValidations } from './dashboard.validation.js';

const router = Router();

// --- Admin only ---
router.get('/overview', auth(USER_ROLE.admin), DashboardControllers.getOverview);
router.get(
  '/analytics',
  auth(USER_ROLE.admin),
  validateRequest(DashboardValidations.analytics),
  DashboardControllers.getAnalytics,
);

export const DashboardRoutes = router;
