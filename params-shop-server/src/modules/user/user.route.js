// ROUTE = maps URL + HTTP method -> [middlewares...] -> controller.
import { Router } from 'express';
import auth from '../../middlewares/auth.js';
import validateRequest from '../../middlewares/validateRequest.js';
import { USER_ROLE } from './user.constant.js';
import { UserValidations } from './user.validation.js';
import { UserControllers } from './user.controller.js';

const router = Router();

// --- Logged-in user: their own account ---
// "/me" must be defined BEFORE "/:id", otherwise Express would treat "me" as an id.
router.get('/me', auth(), UserControllers.getMe);
router.patch('/me', auth(), validateRequest(UserValidations.updateProfileSchema), UserControllers.updateMe);
router.post('/me/addresses', auth(), validateRequest(UserValidations.addAddressSchema), UserControllers.addAddress);
router.patch(
  '/me/addresses/:addressId',
  auth(),
  validateRequest(UserValidations.updateAddressSchema),
  UserControllers.updateAddress,
);
router.delete(
  '/me/addresses/:addressId',
  auth(),
  validateRequest(UserValidations.removeAddressSchema),
  UserControllers.removeAddress,
);

// --- Admin only ---
router.get('/', auth(USER_ROLE.admin), UserControllers.getAllUsers);
router.get('/:id', auth(USER_ROLE.admin), validateRequest(UserValidations.getUserByIdSchema), UserControllers.getUserById);
router.patch(
  '/:id',
  auth(USER_ROLE.admin),
  validateRequest(UserValidations.adminUpdateUserSchema),
  UserControllers.adminUpdateUser,
);

export const UserRoutes = router;
