// Vitest configuration for the backend tests.
// Run with: npm test (once) or npm run test:watch (re-runs on every save).
import { defineConfig } from 'vitest/config';

export default defineConfig({
  test: {
    environment: 'node',
    include: ['tests/**/*.test.js'],
    setupFiles: ['tests/setup.js'], // runs before every test file
    // Fixed values so tests never depend on your real .env.
    // (dotenv never overrides variables that are already set, so these win.)
    env: {
      NODE_ENV: 'test',
      JWT_ACCESS_SECRET: 'test-access-secret',
      JWT_REFRESH_SECRET: 'test-refresh-secret',
      BCRYPT_SALT_ROUNDS: '4', // low on purpose: hashing is slow, and tests hash a lot
      // Fake, so no test can ever reach your real Cloudinary account (upload.test.js also fakes the upload).
      CLOUDINARY_CLOUD_NAME: 'test-cloud',
      CLOUDINARY_API_KEY: 'test-key',
      CLOUDINARY_API_SECRET: 'test-secret',
    },
    // Starting an in-memory MongoDB can take a few seconds the first time.
    hookTimeout: 60_000,
  },
});
