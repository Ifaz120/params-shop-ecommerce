import { describe, it, expect } from 'vitest';
import mongoose from 'mongoose';
import { api, registerCustomer } from './helpers.js';

describe('GET /health', () => {
  it('returns 200 when the database is connected', async () => {
    const res = await api().get('/health').expect(200);
    expect(res.body).toMatchObject({ success: true, status: 'ok', database: 'connected' });
    expect(typeof res.body.uptime).toBe('number');
  });

  it('returns 503 when the database is not connected', async () => {
    Object.defineProperty(mongoose.connection, 'readyState', { value: 0, configurable: true });
    try {
      const res = await api().get('/health').expect(503);
      expect(res.body).toMatchObject({ success: false, status: 'unavailable', database: 'disconnected' });
    } finally {
      delete mongoose.connection.readyState; // remove our fake -> the real getter is back
    }
  });
});

describe('refresh cookie', () => {
  it('is httpOnly and SameSite=Lax (first-party through the Next.js proxy)', async () => {
    const { cookie } = await registerCustomer();
    expect(cookie[0]).toMatch(/HttpOnly/);
    expect(cookie[0]).toMatch(/SameSite=Lax/);
  });
});
