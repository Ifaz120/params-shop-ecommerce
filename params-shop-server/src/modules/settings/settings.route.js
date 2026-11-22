// ROUTE = maps URL + HTTP method -> [middlewares...] -> controller.
import { Router } from 'express';
import auth from '../../middlewares/auth.js';
import validateRequest from '../../middlewares/validateRequest.js';
import { USER_ROLE } from '../user/user.constant.js';
import { SettingsValidations } from './settings.validation.js';
import { SettingsControllers } from './settings.controller.js';

const router = Router();

// --- Public: the storefront needs name, logo, contact, currency, shipping fees ---
router.get('/', SettingsControllers.getPublicSettings);

// --- Admin only ---
router.get('/admin', auth(USER_ROLE.admin), SettingsControllers.getAdminSettings);
router.patch(
  '/',
  auth(USER_ROLE.admin),
  validateRequest(SettingsValidations.updateSettingsSchema),
  SettingsControllers.updateSettings,
);

export const SettingsRoutes = router;
