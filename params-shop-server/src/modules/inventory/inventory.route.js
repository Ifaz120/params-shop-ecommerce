// ROUTE = maps URL + HTTP method -> [middlewares...] -> controller.
import { Router } from 'express';
import auth from '../../middlewares/auth.js';
import validateRequest from '../../middlewares/validateRequest.js';
import { USER_ROLE } from '../user/user.constant.js';
import { InventoryControllers } from './inventory.controller.js';
import { InventoryValidations } from './inventory.validation.js';

const router = Router();
const admin = auth(USER_ROLE.admin);

// --- Admin only ---
router.get('/', admin, validateRequest(InventoryValidations.list), InventoryControllers.getInventory);
router.patch('/:variantId', admin, validateRequest(InventoryValidations.setStock), InventoryControllers.setStock);

export const InventoryRoutes = router;
