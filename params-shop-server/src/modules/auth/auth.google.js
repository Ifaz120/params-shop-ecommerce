// Checks the "credential" the Google button gives the browser: a token signed by Google.
// Never trust an email sent by the client; only what Google signed.
import { OAuth2Client } from 'google-auth-library';
import { status as httpStatus } from 'http-status';
import config from '../../config/index.js';
import AppError from '../../errors/AppError.js';

const client = new OAuth2Client();

export const verifyGoogleCredential = async (credential) => {
  if (!config.googleClientId) {
    throw new AppError(httpStatus.SERVICE_UNAVAILABLE, 'Google sign-in is not set up on the server');
  }
  try {
    // Checks Google's signature, the expiry, and that the token was made for OUR app (audience).
    const ticket = await client.verifyIdToken({ idToken: credential, audience: config.googleClientId });
    return ticket.getPayload(); // { sub, email, email_verified, name, picture, hd? }
  } catch {
    throw new AppError(httpStatus.UNAUTHORIZED, 'Google sign-in failed. Please try again.');
  }
};
