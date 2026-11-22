// Auth module: register, login, refresh-token, logout, change-password.
import { afterEach, describe, expect, it, vi } from 'vitest';
import { User } from '../src/modules/user/user.model.js';
import { api, bearer, createAdmin, registerCustomer } from './helpers.js';

const AUTH = '/api/v1/auth';

describe('POST /auth/register', () => {
  it('creates a customer, returns an access token and sets the refresh cookie', async () => {
    const res = await api()
      .post(`${AUTH}/register`)
      .send({ name: 'Ifaz', email: 'IFAZ@Example.com', password: 'secret123' })
      .expect(201);

    expect(res.body.success).toBe(true);
    expect(res.body.data.accessToken).toEqual(expect.any(String));
    expect(res.body.data.user).toMatchObject({ name: 'Ifaz', email: 'ifaz@example.com', role: 'customer' });
    expect(res.body.data.user.password).toBeUndefined(); // never leaks the hash
    expect(res.headers['set-cookie'][0]).toMatch(/^refreshToken=.+HttpOnly/);
  });

  it('ignores a role sent by the client (no self-made admins)', async () => {
    const res = await api()
      .post(`${AUTH}/register`)
      .send({ name: 'Sneaky', email: 'sneaky@test.com', password: 'secret123', role: 'admin' })
      .expect(201);

    expect(res.body.data.user.role).toBe('customer');
  });

  it('rejects an email that is already registered', async () => {
    const { user } = await registerCustomer();
    const res = await api()
      .post(`${AUTH}/register`)
      .send({ name: 'Again', email: user.email, password: 'secret123' })
      .expect(409);

    expect(res.body.message).toBe('Email is already registered');
  });

  it('returns every validation problem in errorSources', async () => {
    const res = await api().post(`${AUTH}/register`).send({ name: 'A', email: 'not-an-email', password: '1' }).expect(400);

    expect(res.body.success).toBe(false);
    const paths = res.body.errorSources.map((e) => e.path);
    expect(paths).toEqual(expect.arrayContaining(['name', 'email', 'password']));
  });
});

describe('POST /auth/login', () => {
  it('logs in with the right password', async () => {
    const { user, password } = await registerCustomer();
    const res = await api().post(`${AUTH}/login`).send({ email: user.email, password }).expect(200);

    expect(res.body.data.accessToken).toEqual(expect.any(String));
    expect(res.headers['set-cookie'][0]).toMatch(/^refreshToken=/);
  });

  it('gives the same message for a wrong password and an unknown email', async () => {
    const { user } = await registerCustomer();
    const wrongPassword = await api().post(`${AUTH}/login`).send({ email: user.email, password: 'nope123' }).expect(401);
    const unknownEmail = await api().post(`${AUTH}/login`).send({ email: 'ghost@test.com', password: 'nope123' }).expect(401);

    expect(wrongPassword.body.message).toBe('Invalid email or password');
    expect(unknownEmail.body.message).toBe(wrongPassword.body.message);
  });

  it('refuses a blocked user', async () => {
    const { user, password } = await registerCustomer();
    await User.updateOne({ _id: user._id }, { isBlocked: true });

    const res = await api().post(`${AUTH}/login`).send({ email: user.email, password }).expect(403);
    expect(res.body.message).toBe('Your account is blocked');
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
    const { user, accessToken } = await registerCustomer();
    const res = await api().get('/api/v1/users/me').set(bearer(accessToken)).expect(200);
    expect(res.body.data.email).toBe(user.email);
  });

  it('keeps customers out of admin-only routes, lets admins in', async () => {
    const customer = await registerCustomer();
    const admin = await createAdmin();

    await api().get('/api/v1/users').set(bearer(customer.accessToken)).expect(403);
    await api().get('/api/v1/users').set(bearer(admin.accessToken)).expect(200);
  });
});

describe('POST /auth/refresh-token', () => {
  it('gives a new access token when the refresh cookie is valid', async () => {
    const { cookie } = await registerCustomer();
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

  it('refuses a wrong old password', async () => {
    const { accessToken } = await registerCustomer();
    await api()
      .patch(`${AUTH}/change-password`)
      .set(bearer(accessToken))
      .send({ oldPassword: 'wrong', newPassword: 'newsecret1' })
      .expect(401);
  });

  it('changes the password and invalidates tokens issued before the change', async () => {
    const { user, password, accessToken: oldToken, cookie: oldCookie } = await registerCustomer();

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
