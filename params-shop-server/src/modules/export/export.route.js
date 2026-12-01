// ROUTE = maps URL + HTTP method -> [middlewares...] -> controller.
// No validation file: the endpoints take no input.
import { Router } from 'express';
import auth from '../../middlewares/auth.js';
import { USER_ROLE } from '../user/user.constant.js';
import { ExportControllers } from './export.controller.js';

const router = Router();

// --- Admin only ---
router.get('/orders', auth(USER_ROLE.admin), ExportControllers.orders);
router.get('/products', auth(USER_ROLE.admin), ExportControllers.products);
router.get('/customers', auth(USER_ROLE.admin), ExportControllers.customers);

export const ExportRoutes = router;
