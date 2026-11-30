// Store Settings module: one admin-editable record, created with defaults on first use.
import { describe, expect, it } from 'vitest';
import { StoreSettings } from '../src/modules/settings/settings.model.js';
import toDotPaths from '../src/utils/toDotPaths.js';
import { api, bearer, createAdmin, signInCustomer } from './helpers.js';

const SETTINGS = '/api/v1/settings';

const patchAsAdmin = async (body) => {
  const { accessToken } = await createAdmin();
  return api().patch(SETTINGS).set(bearer(accessToken)).send(body);
};

describe('GET /settings (public)', () => {
  it('creates the record with Params defaults on first use', async () => {
    const res = await api().get(SETTINGS).expect(200);

    expect(res.body.data).toMatchObject({
      storeName: 'Params',
      logo: null,
      currency: { code: 'BDT', symbol: '৳' },
      shipping: { insideDhakaFee: 70, outsideDhakaFee: 130, freeShippingThreshold: null },
      orderNumberPrefix: 'PS',
    });
    expect(await StoreSettings.countDocuments()).toBe(1);
  });

  it('hides admin-only fields and internal fields', async () => {
    const res = await api().get(SETTINGS).expect(200);
    expect(res.body.data.lowStockThreshold).toBeUndefined();
    expect(res.body.data.key).toBeUndefined();
  });

  it('never creates a second record, even with many requests at once on a fresh database', async () => {
    await Promise.all(Array.from({ length: 10 }, () => api().get(SETTINGS).expect(200)));
    expect(await StoreSettings.countDocuments()).toBe(1);
  });
});

describe('reading settings', () => {
  it('does not change the record', async () => {
    await api().get(SETTINGS).expect(200);
    const before = (await StoreSettings.findOne()).updatedAt;
    await new Promise((resolve) => setTimeout(resolve, 20));
    await api().get(SETTINGS).expect(200);
    expect((await StoreSettings.findOne()).updatedAt).toEqual(before);
  });
});

describe('GET /settings/admin', () => {
  it('shows admins every field', async () => {
    const { accessToken } = await createAdmin();
    const res = await api().get(`${SETTINGS}/admin`).set(bearer(accessToken)).expect(200);
    expect(res.body.data.lowStockThreshold).toBe(5);
  });

  it('is closed to customers and anonymous visitors', async () => {
    const { accessToken } = await signInCustomer();
    await api().get(`${SETTINGS}/admin`).set(bearer(accessToken)).expect(403);
    await api().get(`${SETTINGS}/admin`).expect(401);
  });
});

describe('PATCH /settings', () => {
  it('is admin only', async () => {
    const { accessToken } = await signInCustomer();
    await api().patch(SETTINGS).set(bearer(accessToken)).send({ storeName: 'Hacked' }).expect(403);
    await api().patch(SETTINGS).send({ storeName: 'Hacked' }).expect(401);
  });

  it('updates only the nested fields that were sent', async () => {
    const res = await patchAsAdmin({ shipping: { insideDhakaFee: 60 } }).then((r) => r.body);

    expect(res.data.shipping).toEqual({ insideDhakaFee: 60, outsideDhakaFee: 130, freeShippingThreshold: null });
    expect(res.data.storeName).toBe('Params'); // untouched
  });

  it('keeps earlier changes when a later update changes something else', async () => {
    await patchAsAdmin({ storeName: 'Rahim Fashion', contact: { phone: '01712345678' } }).then((r) => r.status);
    const res = await patchAsAdmin({ contact: { email: 'HELLO@rahim.com' } });

    expect(res.status).toBe(200);
    expect(res.body.data.storeName).toBe('Rahim Fashion');
    expect(res.body.data.contact).toMatchObject({ phone: '01712345678', email: 'hello@rahim.com' });
  });

  it('sets and clears the free-shipping threshold', async () => {
    let res = await patchAsAdmin({ shipping: { freeShippingThreshold: 2000 } });
    expect(res.body.data.shipping.freeShippingThreshold).toBe(2000);

    res = await patchAsAdmin({ shipping: { freeShippingThreshold: null } });
    expect(res.body.data.shipping.freeShippingThreshold).toBeNull();
  });

  it('treats an empty string as "clear this field"', async () => {
    await patchAsAdmin({ logo: 'https://res.cloudinary.com/demo/logo.png' });
    const res = await patchAsAdmin({ logo: '', socialLinks: { facebook: '' } });

    expect(res.status).toBe(200);
    expect(res.body.data.logo).toBeNull();
    expect(res.body.data.socialLinks.facebook).toBeNull();
  });

  it('uppercases the order number prefix and currency code', async () => {
    const res = await patchAsAdmin({ orderNumberPrefix: 'rf', currency: { code: 'usd', symbol: '$' } });
    expect(res.body.data.orderNumberPrefix).toBe('RF');
    expect(res.body.data.currency).toEqual({ code: 'USD', symbol: '$' });
  });

  it.each([
    ['a fractional fee', { shipping: { insideDhakaFee: 70.5 } }, 'shipping.insideDhakaFee'],
    ['a negative fee', { shipping: { outsideDhakaFee: -10 } }, 'shipping.outsideDhakaFee'],
    ['a fee sent as text', { shipping: { outsideDhakaFee: '130' } }, 'shipping.outsideDhakaFee'],
    ['a bad prefix', { orderNumberPrefix: 'PS-1234' }, 'orderNumberPrefix'],
    ['a bad currency code', { currency: { code: 'TAKA' } }, 'currency.code'],
    ['a non-URL logo', { logo: 'logo.png' }, 'logo'],
    ['a bad email', { contact: { email: 'nope' } }, 'contact.email'],
    ['a fractional low-stock threshold', { lowStockThreshold: 2.5 }, 'lowStockThreshold'],
  ])('rejects %s', async (_label, body, path) => {
    const res = await patchAsAdmin(body);
    expect(res.status).toBe(400);
    expect(res.body.errorSources.map((e) => e.path)).toContain(path);
  });

  it('ignores fields that are not settings', async () => {
    const res = await patchAsAdmin({ key: 'hacked', storeName: 'Params BD', randomField: 1 });

    expect(res.status).toBe(200);
    expect(res.body.data.randomField).toBeUndefined();
    expect(await StoreSettings.countDocuments({ key: 'store' })).toBe(1);
  });
});

describe('toDotPaths()', () => {
  it('flattens nested objects but keeps arrays, null and Dates whole', () => {
    const date = new Date();
    expect(toDotPaths({ a: { b: 1, c: { d: null } }, list: [1, 2], at: date, skip: undefined })).toEqual({
      'a.b': 1,
      'a.c.d': null,
      list: [1, 2],
      at: date,
    });
  });
});
