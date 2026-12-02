// Auth module: Google sign-in (customers), password login (admins), refresh-token, logout, change-password.
import { OAuth2Client } from 'google-auth-library';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import app from '../src/app.js';
import config from '../src/config/index.js';
import { createAuthTokens } from '../src/modules/auth/auth.utils.js';
import { User } from '../src/modules/user/user.model.js';
import { api, bearer, createAdmin, signInCustomer } from './helpers.js';

const AUTH = '/api/v1/auth';

// We can't make real Google tokens in a test, so Google's check is replaced:
// googleSays(profile) = "this credential is genuine and belongs to profile".
const verify = vi.spyOn(OAuth2Client.prototype, 'verifyIdToken');
const profile = (overrides = {}) => ({
  sub: 'google-123', email: 'rahim@gmail.com', email_verified: true, name: 'Rahim Uddin',
  picture: 'https://lh3.googleusercontent.com/a/photo', ...overrides,
});
const googleSays = (data) => verify.mockResolvedValue({ getPayload: () => data });
const google = (body = { credential: 'signed-by-google' }) => api().post(`${AUTH}/google`).send(body);

beforeEach(() => {
  config.googleClientId = 'test-client-id';
  verify.mockReset();
});

// An account from before customers moved to Google: it has a password and no googleId.
const createPasswordCustomer = (email = 'rahim@gmail.com') =>
  User.create({ name: 'Old Account', email, password: 'secret123' });

describe('POST /auth/google', () => {
  it('creates a customer on first sign-in and sets the refresh cookie', async () => {
    googleSays(profile({ email: 'Rahim@Gmail.com' }));
    const res = await google().expect(200);

    expect(res.body.data.accessToken).toEqual(expect.any(String));
    expect(res.body.data.user).toMatchObject({ name: 'Rahim Uddin', email: 'rahim@gmail.com', role: 'customer' });
    expect(res.body.data.user.googleId).toBeUndefined();
    expect(res.headers['set-cookie'][0]).toMatch(/^refreshToken=.+HttpOnly/);
    await api().get('/api/v1/users/me').set(bearer(res.body.data.accessToken)).expect(200);
  });

  it('checks the credential against our own client ID', async () => {
    googleSays(profile());
    await google().expect(200);
    expect(verify).toHaveBeenCalledWith({ idToken: 'signed-by-google', audience: 'test-client-id' });
  });

  it('signs the same person into the same account, even if their email changes', async () => {
    googleSays(profile());
    const first = await google().expect(200);
    googleSays(profile({ email: 'new-address@gmail.com' }));
    const second = await google().expect(200);

    expect(second.body.data.user._id).toBe(first.body.data.user._id);
    expect(await User.countDocuments()).toBe(1);
  });

  it('ignores a role or email sent by the client', async () => {
    googleSays(profile());
    const res = await google({ credential: 'x', role: 'admin', email: 'someone@else.com' }).expect(200);
    expect(res.body.data.user).toMatchObject({ role: 'customer', email: 'rahim@gmail.com' });
  });

  it('rejects a credential Google does not accept', async () => {
    verify.mockRejectedValue(new Error('Wrong recipient'));
    await google().expect(401);
    expect(await User.countDocuments()).toBe(0);
  });

  it('rejects an unverified Google email', async () => {
    googleSays(profile({ email_verified: false }));
    await google().expect(401);
    expect(await User.countDocuments()).toBe(0);
  });

  it('requires a credential', async () => {
    await google({}).expect(400);
  });

  it('says so when the server has no client ID', async () => {
    config.googleClientId = undefined;
    await google().expect(503);
  });

  it('refuses a blocked customer', async () => {
    googleSays(profile());
    await google().expect(200);
    await User.updateOne({ email: 'rahim@gmail.com' }, { isBlocked: true });
    const res = await google().expect(403);
    expect(res.body.message).toBe('Your account is blocked');
  });

  it('never signs in an admin, and leaves the admin password alone', async () => {
    const { user, password } = await createAdmin();
    googleSays(profile({ email: user.email, hd: 'test.com' }));
    await google().expect(403);

    await api().post(`${AUTH}/login`).send({ email: user.email, password }).expect(200);
  });

  it('refuses an admin even if the account has a Google ID', async () => {
    await User.create({ name: 'Boss', email: 'rahim@gmail.com', googleId: 'google-123', role: 'admin' });
    googleSays(profile());
    await google().expect(403);
  });

  describe('an existing password account with the same email', () => {
    afterEach(() => vi.useRealTimers());

    it('is taken over: old password removed and old sessions ended', async () => {
      const old = await createPasswordCustomer();
      const stranger = await signInCustomerFor(old);
      vi.useFakeTimers({ toFake: ['Date'] });
      vi.setSystemTime(Date.now() + 5_000); // tokens count in whole seconds

      googleSays(profile());
      const res = await google().expect(200);

      expect(res.body.data.user._id).toBe(old._id.toString());
      const saved = await User.findById(old._id).select('+password');
      expect(saved.password).toBeUndefined();
      expect(saved.googleId).toBe('google-123');
      await api().get('/api/v1/users/me').set(bearer(stranger.accessToken)).expect(401);
      await api().post(`${AUTH}/refresh-token`).set('Cookie', stranger.cookie).expect(401);
      await api().get('/api/v1/users/me').set(bearer(res.body.data.accessToken)).expect(200);
    });

    it('is not taken over when Google does not control that email', async () => {
      await createPasswordCustomer('rahim@company.com');
      googleSays(profile({ email: 'rahim@company.com' })); // no "hd": not a Workspace address
      await google().expect(409);
    });

    it('is not handed to a second Google account', async () => {
      googleSays(profile());
      await google().expect(200);
      googleSays(profile({ sub: 'google-999' }));
      await google().expect(409);
    });
  });
});

const signInCustomerFor = async (user) => {
  const { accessToken, refreshToken } = createAuthTokens(user);
  return { accessToken, cookie: `refreshToken=${refreshToken}` };
};

describe('POST /auth/login (admins only)', () => {
  it('logs an admin in', async () => {
    const { user, password } = await createAdmin();
    const res = await api().post(`${AUTH}/login`).send({ email: user.email, password }).expect(200);
    expect(res.headers['set-cookie'][0]).toMatch(/^refreshToken=/);
  });

  it('gives the same message for a wrong password, an unknown email and a customer', async () => {
    const { user } = await createAdmin();
    const customer = await createPasswordCustomer();

    for (const body of [
      { email: user.email, password: 'nope123' },
      { email: 'ghost@test.com', password: 'nope123' },
      { email: customer.email, password: 'secret123' }, // right password, but not an admin
    ]) {
      const res = await api().post(`${AUTH}/login`).send(body).expect(401);
      expect(res.body.message).toBe('Invalid email or password');
    }
  });

  it('refuses a blocked admin', async () => {
    const { user, password } = await createAdmin();
    await User.updateOne({ _id: user._id }, { isBlocked: true });
    await api().post(`${AUTH}/login`).send({ email: user.email, password }).expect(403);
  });

  it('has no password registration any more', async () => {
    await api().post(`${AUTH}/register`).send({ name: 'A B', email: 'a@b.com', password: 'secret123' }).expect(404);
  });
});

describe('login attempt limit', () => {
  // Counts live in memory for the whole test file, so every test uses its own email.
  const attempt = (email, password, ip) => {
    const request = api().post(`${AUTH}/login`).send({ email, password });
    return ip ? request.set('X-Forwarded-For', ip) : request;
  };
  const fail = async (email, times, ip) => {
    for (let i = 0; i < times; i++) await attempt(email, 'wrong-password', ip).expect(401);
  };

  it('refuses even the right password after 5 wrong ones', async () => {
    const { user, password } = await createAdmin({ email: 'limit-a@test.com' });
    await fail(user.email, 5);
    const res = await attempt(user.email.toUpperCase(), password).expect(429);
    expect(res.body.message).toBe('Too many failed login attempts. Try again in 15 minutes.');
  });

  it('does not count successful logins', async () => {
    const { user, password } = await createAdmin({ email: 'limit-b@test.com' });
    await fail(user.email, 4);
    for (let i = 0; i < 6; i++) await attempt(user.email, password).expect(200);
  });

  it('does not block other accounts', async () => {
    const { user, password } = await createAdmin({ email: 'limit-c@test.com' });
    await fail('limit-other@test.com', 5);
    await attempt(user.email, password).expect(200);
  });

  it('stops guesses spread over many addresses', async () => {
    app.set('trust proxy', 1);
    try {
      for (let i = 0; i < 6; i++) await fail('limit-d@test.com', 5, `10.0.0.${i}`);
      await attempt('limit-d@test.com', 'wrong-password', '10.0.1.1').expect(429);
    } finally {
      app.set('trust proxy', false);
    }
  });
});

describe('admin role changes', () => {
  it('cannot make an admin out of an account without a password', async () => {
    const admin = await createAdmin();
    const { user } = await signInCustomer();
    await api().patch(`/api/v1/users/${user._id}`).set(bearer(admin.accessToken)).send({ role: 'admin' }).expect(409);
    expect((await User.findById(user._id)).role).toBe('customer');
  });
});

describe('protected routes (auth middleware)', () => {
  it('rejects requests without a token', async () => {
    await api().get('/api/v1/users/me').expect(401);
  });

  it('rejects a garbage token', async () => {
    await api().get('/api/v1/users/me').set(bearer('not.a.real.token')).expect(401);
  });

  it('accepts a valid token', async () => {
    const { user, accessToken } = await signInCustomer();
    const res = await api().get('/api/v1/users/me').set(bearer(accessToken)).expect(200);
    expect(res.body.data.email).toBe(user.email);
  });

  it('keeps customers out of admin-only routes, lets admins in', async () => {
    const customer = await signInCustomer();
    const admin = await createAdmin();

    await api().get('/api/v1/users').set(bearer(customer.accessToken)).expect(403);
    await api().get('/api/v1/users').set(bearer(admin.accessToken)).expect(200);
  });
});

describe('POST /auth/refresh-token', () => {
  it('gives a new access token when the refresh cookie is valid', async () => {
    const { cookie } = await signInCustomer();
    const res = await api().post(`${AUTH}/refresh-token`).set('Cookie', cookie).expect(200);
    expect(res.body.data.accessToken).toEqual(expect.any(String));
  });

  it('fails without the cookie', async () => {
    await api().post(`${AUTH}/refresh-token`).expect(400);
  });

  it('fails with a forged cookie', async () => {
    await api().post(`${AUTH}/refresh-token`).set('Cookie', 'refreshToken=forged').expect(401);
  });
});

describe('POST /auth/logout', () => {
  it('clears the refresh cookie', async () => {
    const res = await api().post(`${AUTH}/logout`).expect(200);
    expect(res.headers['set-cookie'][0]).toMatch(/^refreshToken=;/);
  });
});

describe('PATCH /auth/change-password', () => {
  afterEach(() => vi.useRealTimers());

  it('is for admins only', async () => {
    const { accessToken } = await signInCustomer();
    await api()
      .patch(`${AUTH}/change-password`)
      .set(bearer(accessToken))
      .send({ oldPassword: 'anything', newPassword: 'newsecret1' })
      .expect(403);
  });

  it('refuses a wrong old password', async () => {
    const { accessToken } = await createAdmin();
    await api()
      .patch(`${AUTH}/change-password`)
      .set(bearer(accessToken))
      .send({ oldPassword: 'wrong', newPassword: 'newsecret1' })
      .expect(401);
  });

  it('refuses a weak or unchanged new password and keeps the old one working', async () => {
    const { user, password, accessToken } = await createAdmin();
    const change = (newPassword) =>
      api().patch(`${AUTH}/change-password`).set(bearer(accessToken)).send({ oldPassword: password, newPassword });

    await change('short1').expect(400); // under 10 characters
    await change('x'.repeat(73)).expect(400); // over bcrypt's 72-byte limit
    await change(password).expect(400); // same as the old one
    await api().post(`${AUTH}/login`).send({ email: user.email, password }).expect(200); // nothing changed
  });

  it('changes the password and invalidates tokens issued before the change', async () => {
    const { user, password, accessToken: oldToken, cookie: oldCookie } = await createAdmin();

    // Tokens store their issue time in whole seconds. Move the clock forward so the
    // password change clearly happens AFTER the old tokens were issued.
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.now() + 5_000);

    const res = await api()
      .patch(`${AUTH}/change-password`)
      .set(bearer(oldToken))
      .send({ oldPassword: password, newPassword: 'newsecret1' })
      .expect(200);
    const newToken = res.body.data.accessToken;

    await api().get('/api/v1/users/me').set(bearer(oldToken)).expect(401); // old access token is dead
    await api().post(`${AUTH}/refresh-token`).set('Cookie', oldCookie).expect(401); // old refresh token too
    await api().get('/api/v1/users/me').set(bearer(newToken)).expect(200); // new one works

    await api().post(`${AUTH}/login`).send({ email: user.email, password }).expect(401); // old password gone
    await api().post(`${AUTH}/login`).send({ email: user.email, password: 'newsecret1' }).expect(200);
  });
});
