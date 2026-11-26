import jwt from 'jsonwebtoken';
import config from '../../config/index.js';

// payload example: { userId, role }
export const createToken = (payload, secret, expiresIn) => jwt.sign(payload, secret, { expiresIn });

export const verifyToken = (token, secret) => jwt.verify(token, secret);

// Creates both tokens for a user.
//  - accessToken: short-lived, sent in the "Authorization: Bearer ..." header on every request.
//  - refreshToken: long-lived, kept in an httpOnly cookie, used ONLY to get a new accessToken.
export const createAuthTokens = (user) => {
  const payload = { userId: user._id.toString(), role: user.role };
  return {
    accessToken: createToken(payload, config.jwt.accessSecret, config.jwt.accessExpiresIn),
    refreshToken: createToken(payload, config.jwt.refreshSecret, config.jwt.refreshExpiresIn),
  };
};

// JWT "iat" (issued at) is in SECONDS; passwordChangedAt is a Date (milliseconds).
export const isTokenIssuedBeforePasswordChange = (passwordChangedAt, tokenIssuedAt) => {
  if (!passwordChangedAt) return false;
  return Math.floor(passwordChangedAt.getTime() / 1000) > tokenIssuedAt;
};

// Options for the refreshToken cookie.
// httpOnly -> JavaScript in the browser can't read it (protects against XSS stealing it).
// secure   -> only sent over HTTPS (in production).
// sameSite -> 'lax' by default: the Next.js app proxies /api/* to this server, so the cookie is first-party
//             (see COOKIE_SAME_SITE in config for the direct cross-domain case).
export const refreshCookieOptions = {
  httpOnly: true,
  secure: config.nodeEnv === 'production',
  sameSite: config.cookieSameSite,
  maxAge: 30 * 24 * 60 * 60 * 1000, // 30 days, keep in sync with JWT_REFRESH_EXPIRES_IN
};
