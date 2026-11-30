// ROUTE = maps URL + HTTP method -> [middlewares...] -> controller.
// No validation file: the endpoint takes no input.
import { Router } from 'express';
import auth from '../../middlewares/auth.js';
import { USER_ROLE } from '../user/user.constant.js';
import { DashboardControllers } from './dashboard.controller.js';

const router = Router();

// --- Admin only ---
router.get('/overview', auth(USER_ROLE.admin), DashboardControllers.getOverview);

export const DashboardRoutes = router;
