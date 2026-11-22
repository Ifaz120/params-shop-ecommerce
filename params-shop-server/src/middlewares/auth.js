// Protects routes. Usage:
//   router.get('/me', auth(), controller)                  -> any logged-in user
//   router.post('/', auth(USER_ROLE.admin), controller)    -> admins only
// Reads "Authorization: Bearer <accessToken>", verifies it, loads the user into req.user.
import jwt from 'jsonwebtoken';
import { status as httpStatus } from 'http-status';
import config from '../config/index.js';
import AppError from '../errors/AppError.js';
import { User } from '../modules/user/user.model.js';
import { isTokenIssuedBeforePasswordChange } from '../modules/auth/auth.utils.js';

const auth = (...allowedRoles) => async (req, res, next) => {
  const header = req.headers.authorization;
  const token = header?.startsWith('Bearer ') ? header.split(' ')[1] : null;
  if (!token) throw new AppError(httpStatus.UNAUTHORIZED, 'You are not logged in');

  let decoded;
  try {
    decoded = jwt.verify(token, config.jwt.accessSecret);
  } catch {
    throw new AppError(httpStatus.UNAUTHORIZED, 'Invalid or expired token');
  }

  const user = await User.findById(decoded.userId);
  if (!user || user.isDeleted) throw new AppError(httpStatus.UNAUTHORIZED, 'User no longer exists');
  if (user.isBlocked) throw new AppError(httpStatus.FORBIDDEN, 'Your account is blocked');

  // A token issued BEFORE the last password change is no longer valid.
  if (isTokenIssuedBeforePasswordChange(user.passwordChangedAt, decoded.iat)) {
    throw new AppError(httpStatus.UNAUTHORIZED, 'Password changed recently, please log in again');
  }

  if (allowedRoles.length && !allowedRoles.includes(user.role)) {
    throw new AppError(httpStatus.FORBIDDEN, 'You do not have permission to do this');
  }

  req.user = user;
  next();
};

export default auth;
