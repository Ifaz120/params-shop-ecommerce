// Central place to read environment variables.
// Everything else imports from here instead of touching process.env directly.
import dotenv from 'dotenv';

dotenv.config({ quiet: true });

export default {
  nodeEnv: process.env.NODE_ENV || 'development',
  port: process.env.PORT || 5000,
  databaseUrl: process.env.DATABASE_URL,
  clientUrl: process.env.CLIENT_URL || 'http://localhost:3000',
  // This server's own PUBLIC address (no trailing slash). The payment gateway calls back to it, so on Render
  // it must be the Render URL. Locally the default is fine for browser redirects, but not for the gateway's IPN.
  serverUrl: (process.env.SERVER_URL || `http://localhost:${process.env.PORT || 5000}`).replace(/\/+$/, ''),
  // Number of reverse proxies in front of us (Render, Nginx...). Needed so req.ip / req.protocol are the
  // real client's, not the proxy's. 0 = none (local dev).
  trustProxy: Number(process.env.TRUST_PROXY ?? (process.env.NODE_ENV === 'production' ? 1 : 0)),
  // 'lax' works because the browser talks to the Next.js domain only (it proxies /api/* to us), so the
  // cookie is first-party. Use 'none' only if the browser calls this API directly from another domain.
  cookieSameSite: process.env.COOKIE_SAME_SITE || 'lax',
  // OAuth Client ID from Google Cloud Console (not a secret). Customers sign in with Google.
  googleClientId: process.env.GOOGLE_CLIENT_ID,
  // Where admin picture uploads are stored (cloudinary.com -> Settings -> API Keys). The secret stays on the server.
  cloudinary: {
    cloudName: process.env.CLOUDINARY_CLOUD_NAME,
    apiKey: process.env.CLOUDINARY_API_KEY,
    apiSecret: process.env.CLOUDINARY_API_SECRET,
  },
  // Online payment (SSLCommerz). isLive=false -> sandbox. The password stays on the server.
  sslcommerz: {
    storeId: process.env.SSLCOMMERZ_STORE_ID,
    storePassword: process.env.SSLCOMMERZ_STORE_PASSWORD,
    isLive: process.env.SSLCOMMERZ_IS_LIVE === 'true',
  },
  bcryptSaltRounds: Number(process.env.BCRYPT_SALT_ROUNDS) || 10,
  jwt: {
    accessSecret: process.env.JWT_ACCESS_SECRET,
    accessExpiresIn: process.env.JWT_ACCESS_EXPIRES_IN || '1d',
    refreshSecret: process.env.JWT_REFRESH_SECRET,
    refreshExpiresIn: process.env.JWT_REFRESH_EXPIRES_IN || '30d',
  },
};
