// SERVICE = business logic + database work. Knows nothing about req/res.
import { status as httpStatus } from 'http-status';
import config from '../../config/index.js';
import AppError from '../../errors/AppError.js';
import { User } from '../user/user.model.js';
import { USER_ROLE } from '../user/user.constant.js';
import { verifyGoogleCredential } from './auth.google.js';
import { createAuthTokens, createToken, verifyToken, isTokenIssuedBeforePasswordChange } from './auth.utils.js';

const adminUsesPassword = () =>
  new AppError(httpStatus.FORBIDDEN, 'Admins log in with email and password');

// Shared checks: does the user exist, and are they allowed in?
const assertUserCanLogin = (user) => {
  if (!user || user.isDeleted) throw new AppError(httpStatus.NOT_FOUND, 'User not found');
  if (user.isBlocked) throw new AppError(httpStatus.FORBIDDEN, 'Your account is blocked');
};

// Customers. The first sign-in creates the account, so there is no separate "register".
const googleSignIn = async (credential) => {
  const profile = await verifyGoogleCredential(credential);
  if (!profile?.email || !profile.email_verified) {
    throw new AppError(httpStatus.UNAUTHORIZED, 'Your Google email is not verified');
  }
  const email = profile.email.toLowerCase();

  let user = await User.findOne({ googleId: profile.sub });
  if (!user) {
    const existing = await User.findOne({ email });
    user = existing
      ? await linkGoogleAccount(existing, profile)
      : // role is never taken from outside -> a new account is always a customer.
        await User.create({
          name: profile.name?.trim() || email.split('@')[0],
          email,
          googleId: profile.sub,
          avatar: profile.picture,
        });
  }

  assertUserCanLogin(user);
  if (user.role === USER_ROLE.admin) throw adminUsesPassword();

  return { user, ...createAuthTokens(user) };
};

// An account with this email already exists (made back when customers had passwords).
const linkGoogleAccount = async (user, profile) => {
  if (user.role === USER_ROLE.admin) throw adminUsesPassword();

  // Google only controls the mailbox for Gmail and Google Workspace ("hd") addresses.
  const googleOwnsEmail = user.email.endsWith('@gmail.com') || Boolean(profile.hd);
  if (!googleOwnsEmail || user.googleId) {
    throw new AppError(httpStatus.CONFLICT, 'This email belongs to another account. Please contact us.');
  }

  // We never verified emails, so someone else may have made this account with the owner's address.
  // Remove that password and end every existing session: only the Google owner gets in from now on.
  user.googleId = profile.sub;
  user.password = undefined;
  user.passwordChangedAt = new Date(Date.now() - 1000);
  return user.save();
};

// Admins only. Same message for every failure, so nobody can find out which emails exist.
const login = async ({ email, password }) => {
  // password has select:false in the schema, so we must ask for it explicitly.
  const user = await User.findOne({ email }).select('+password');

  if (!user || user.role !== USER_ROLE.admin || !(await user.isPasswordMatched(password))) {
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

export const AuthServices = { googleSignIn, login, refreshToken, changePassword };
