// Stops someone guessing the admin password over and over. Only FAILED logins are counted.
import { ipKeyGenerator, rateLimit } from 'express-rate-limit';
import { status as httpStatus } from 'http-status';
import AppError from '../../errors/AppError.js';

const MINUTE = 60 * 1000;

const failedLogins = ({ limit, minutes, key }) =>
  rateLimit({
    windowMs: minutes * MINUTE,
    limit,
    skipSuccessfulRequests: true, // a correct password doesn't use up a try
    keyGenerator: key,
    standardHeaders: 'draft-8', // tells the client how long to wait
    legacyHeaders: false,
    // Counts are kept in this server's memory: they start again when the server restarts.
    handler: (req, res, next) => {
      const wait = Math.max(1, Math.ceil((req.rateLimit.resetTime - Date.now()) / MINUTE));
      next(
        new AppError(
          httpStatus.TOO_MANY_REQUESTS,
          `Too many failed login attempts. Try again in ${wait} minute${wait === 1 ? '' : 's'}.`,
        ),
      );
    },
  });

const email = (req) => req.body.email.toLowerCase();

export const loginLimiters = [
  // One visitor guessing at one account: 5 tries, then wait.
  failedLogins({ limit: 5, minutes: 15, key: (req) => `${ipKeyGenerator(req.ip)}|${email(req)}` }),
  // Backstop for guesses spread over many addresses. Set high, because anyone who knows the
  // email could use this one to lock the real admin out for a while.
  failedLogins({ limit: 30, minutes: 60, key: email }),
];
