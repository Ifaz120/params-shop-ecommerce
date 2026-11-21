// ROUTE = maps URL + HTTP method -> [middlewares...] -> controller.
import { Router } from 'express';
import auth from '../../middlewares/auth.js';
import validateRequest from '../../middlewares/validateRequest.js';
import { AuthValidations } from './auth.validation.js';
import { AuthControllers } from './auth.controller.js';

const router = Router();

router.post('/register', validateRequest(AuthValidations.registerSchema), AuthControllers.register);
router.post('/login', validateRequest(AuthValidations.loginSchema), AuthControllers.login);
router.post('/refresh-token', validateRequest(AuthValidations.refreshTokenSchema), AuthControllers.refreshToken);
router.post('/logout', AuthControllers.logout);
router.patch(
  '/change-password',
  auth(), // any logged-in user
  validateRequest(AuthValidations.changePasswordSchema),
  AuthControllers.changePassword,
);

export const AuthRoutes = router;
