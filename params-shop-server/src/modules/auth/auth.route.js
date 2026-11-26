// ROUTE = maps URL + HTTP method -> [middlewares...] -> controller.
import { Router } from 'express';
import auth from '../../middlewares/auth.js';
import { USER_ROLE } from '../user/user.constant.js';
import validateRequest from '../../middlewares/validateRequest.js';
import { AuthValidations } from './auth.validation.js';
import { AuthControllers } from './auth.controller.js';

const router = Router();

router.post('/google', validateRequest(AuthValidations.googleSignInSchema), AuthControllers.googleSignIn); // customers
router.post('/login', validateRequest(AuthValidations.loginSchema), AuthControllers.login); // admins
router.post('/refresh-token', validateRequest(AuthValidations.refreshTokenSchema), AuthControllers.refreshToken);
router.post('/logout', AuthControllers.logout);
router.patch(
  '/change-password',
  auth(USER_ROLE.admin), // only admins have a password
  validateRequest(AuthValidations.changePasswordSchema),
  AuthControllers.changePassword,
);

export const AuthRoutes = router;
