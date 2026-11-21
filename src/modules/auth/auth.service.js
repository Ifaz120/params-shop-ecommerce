// SERVICE = business logic + database work. Knows nothing about req/res.
import { status as httpStatus } from 'http-status';
import config from '../../config/index.js';
import AppError from '../../errors/AppError.js';
import { User } from '../user/user.model.js';
import { createAuthTokens, createToken, verifyToken, isTokenIssuedBeforePasswordChange } from './auth.utils.js';

// Shared checks: does the user exist, and are they allowed in?
const assertUserCanLogin = (user) => {
  if (!user || user.isDeleted) throw new AppError(httpStatus.NOT_FOUND, 'User not found');
  if (user.isBlocked) throw new AppError(httpStatus.FORBIDDEN, 'Your account is blocked');
};

const register = async (payload) => {
  const exists = await User.exists({ email: payload.email });
  if (exists) throw new AppError(httpStatus.CONFLICT, 'Email is already registered');

  // role is NOT taken from the client -> everyone who registers is a customer.
  const user = await User.create({
    name: payload.name,
    email: payload.email,
    password: payload.password, // hashed by the pre('save') hook in user.model.js
  });

  return { user, ...createAuthTokens(user) }; // log them in right away
};

const login = async ({ email, password }) => {
  // password has select:false in the schema, so we must ask for it explicitly.
  const user = await User.findOne({ email }).select('+password');

  // Same message for "no such email" and "wrong password" so attackers can't
  // find out which emails are registered.
  if (!user || !(await user.isPasswordMatched(password))) {
    throw new AppError(httpStatus.UNAUTHORIZED, 'Invalid email or password');
  }
  assertUserCanLogin(user);

  return { user, ...createAuthTokens(user) };
};

const refreshToken = async (token) => {
  let decoded;
  try {
    decoded = verifyToken(token, config.jwt.refreshSecret);
  } catch {
    throw new AppError(httpStatus.UNAUTHORIZED, 'Invalid or expired refresh token');
  }

  const user = await User.findById(decoded.userId);
  assertUserCanLogin(user);
  if (isTokenIssuedBeforePasswordChange(user.passwordChangedAt, decoded.iat)) {
    throw new AppError(httpStatus.UNAUTHORIZED, 'Password changed recently, please log in again');
  }

  const accessToken = createToken(
    { userId: user._id.toString(), role: user.role },
    config.jwt.accessSecret,
    config.jwt.accessExpiresIn,
  );
  return { accessToken };
};

const changePassword = async (userId, { oldPassword, newPassword }) => {
  const user = await User.findById(userId).select('+password');
  if (!(await user.isPasswordMatched(oldPassword))) {
    throw new AppError(httpStatus.UNAUTHORIZED, 'Old password is incorrect');
  }

  user.password = newPassword; // pre('save') hashes it
  // Subtract 1s so the NEW tokens we issue right after this are not considered "older".
  user.passwordChangedAt = new Date(Date.now() - 1000);
  await user.save();

  return createAuthTokens(user); // old tokens are now invalid; give fresh ones
};

export const AuthServices = { register, login, refreshToken, changePassword };
