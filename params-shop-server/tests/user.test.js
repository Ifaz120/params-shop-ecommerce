// User module: the signed-in user's own profile and saved delivery addresses.
import { beforeEach, describe, expect, it } from 'vitest';
import { User } from '../src/modules/user/user.model.js';
import { MAX_SAVED_ADDRESSES } from '../src/modules/user/user.constant.js';
import { Order } from '../src/modules/order/order.model.js';
import { api, bearer, createAdmin, signInCustomer } from './helpers.js';

const ME = '/api/v1/users/me';
const ADDRESSES = `${ME}/addresses`;

const home = {
  fullName: 'Rahim Uddin',
  phone: '+880 1712-345678',
  district: 'Dhaka',
  area: 'Mirpur',
  addressLine: 'House 12, Road 3',
};
const office = { ...home, fullName: 'Rahim (office)', district: 'Chattogram', area: 'Agrabad', addressLine: 'Level 4' };

let token;
let userId;
beforeEach(async () => {
  ({ accessToken: token, user: { _id: userId } } = await signInCustomer({ phone: '01811111111' }));
});

const add = (body, t = token) => api().post(ADDRESSES).set(bearer(t)).send(body);
const edit = (id, body, t = token) => api().patch(`${ADDRESSES}/${id}`).set(bearer(t)).send(body);

describe('profile (GET / PATCH /users/me)', () => {
  it('needs a login', async () => {
    await api().get(ME).expect(401);
    await api().patch(ME).send({ name: 'X Y' }).expect(401);
  });

  it('returns the profile without secret fields', async () => {
    const { body } = await api().get(ME).set(bearer(token)).expect(200);
    expect(body.data).toMatchObject({ name: 'Test Customer', phone: '01811111111', role: 'customer', addresses: [] });
    expect(body.data).not.toHaveProperty('googleId');
    expect(body.data).not.toHaveProperty('password');
  });

  it('updates name and phone, storing the phone in local form', async () => {
    const { body } = await api().patch(ME).set(bearer(token)).send({ name: '  Rahim Uddin ', phone: '+8801712-345678' }).expect(200);
    expect(body.data).toMatchObject({ name: 'Rahim Uddin', phone: '01712345678' });
  });

  it('removes the phone when it is sent empty', async () => {
    await api().patch(ME).set(bearer(token)).send({ phone: '' }).expect(200);
    expect((await User.findById(userId)).phone).toBeNull();
  });

  it('rejects a bad phone or a too-short name', async () => {
    await api().patch(ME).set(bearer(token)).send({ phone: '12345' }).expect(400);
    await api().patch(ME).set(bearer(token)).send({ name: 'A' }).expect(400);
  });

  it('ignores role, email and isBlocked', async () => {
    await api().patch(ME).set(bearer(token)).send({ role: 'admin', email: 'x@evil.com', isBlocked: true }).expect(200);
    const user = await User.findById(userId);
    expect(user).toMatchObject({ role: 'customer', isBlocked: false });
    expect(user.email).not.toBe('x@evil.com');
  });
});

describe('saved addresses', () => {
  it('adds addresses; the first one becomes the default', async () => {
    const first = (await add(home).expect(201)).body.data;
    expect(first).toHaveLength(1);
    expect(first[0]).toMatchObject({ phone: '01712345678', isDefault: true, note: null });

    const both = (await add(office).expect(201)).body.data;
    expect(both.map((a) => a.isDefault)).toEqual([true, false]);
  });

  it('a new address marked default takes over the default', async () => {
    await add(home);
    const list = (await add({ ...office, isDefault: true }).expect(201)).body.data;
    expect(list.map((a) => a.isDefault)).toEqual([false, true]);
  });

  it('rejects an invalid address', async () => {
    const { body } = await add({ ...home, district: 'Atlantis', phone: '999' }).expect(400);
    expect(body.errorSources.map((s) => s.path).sort()).toEqual(['district', 'phone']);
  });

  it(`allows at most ${MAX_SAVED_ADDRESSES} addresses`, async () => {
    await User.updateOne({ _id: userId }, { addresses: Array.from({ length: MAX_SAVED_ADDRESSES }, () => ({ ...home, phone: '01712345678' })) });
    const { body } = await add(office).expect(409);
    expect(body.message).toMatch(/up to 10/);
  });

  it('edits only the fields sent', async () => {
    const [saved] = (await add({ ...home, note: 'Near the mosque' })).body.data;
    const [after] = (await edit(saved._id, { area: 'Uttara', note: '' }).expect(200)).body.data;
    expect(after).toMatchObject({ _id: saved._id, area: 'Uttara', note: null, fullName: 'Rahim Uddin', isDefault: true });
  });

  it('makes another address the default (only one default at a time)', async () => {
    await add(home);
    const list = (await add(office)).body.data;
    const after = (await edit(list[1]._id, { isDefault: true }).expect(200)).body.data;
    expect(after.map((a) => a.isDefault)).toEqual([false, true]);
  });

  it('cannot un-default an address or send an empty edit', async () => {
    const [saved] = (await add(home)).body.data;
    await edit(saved._id, { isDefault: false }).expect(400);
    await edit(saved._id, {}).expect(400);
    await edit(saved._id, { district: 'Atlantis' }).expect(400);
  });

  it('cannot edit or delete another customer’s address', async () => {
    const [saved] = (await add(home)).body.data;
    const { accessToken: other } = await signInCustomer();
    await edit(saved._id, { area: 'Hacked' }, other).expect(404);
    await api().delete(`${ADDRESSES}/${saved._id}`).set(bearer(other)).expect(404);
    expect((await User.findById(userId)).addresses[0].area).toBe('Mirpur');
  });

  it('deleting the default makes the next one the default', async () => {
    await add(home);
    const [first] = (await add(office)).body.data;
    const left = (await api().delete(`${ADDRESSES}/${first._id}`).set(bearer(token)).expect(200)).body.data;
    expect(left).toHaveLength(1);
    expect(left[0]).toMatchObject({ fullName: office.fullName, isDefault: true });
  });

  it('unknown or malformed ids', async () => {
    await edit('6b0855ac4dff29a56e6d4f62', { area: 'Uttara' }).expect(404);
    await edit('nope', { area: 'Uttara' }).expect(400);
  });
});

describe('admin: customers', () => {
  const USERS = '/api/v1/users';
  let admin;
  beforeEach(async () => {
    admin = bearer((await createAdmin()).accessToken);
  });

  const search = async (query) =>
    (await api().get(USERS).query(query).set(admin).expect(200)).body.data.map((u) => u._id);

  let n = 0;
  const makeOrder = (user, status, totalPrice) =>
    Order.create({
      orderNumber: `PS-${20000 + n++}`,
      user,
      items: [{ product: userId, variant: userId, name: 'Tee', variantTitle: 'Default', price: totalPrice, quantity: 1 }],
      deliveryAddress: { ...home, phone: '01712345678' },
      shippingZone: 'inside_dhaka',
      itemsPrice: totalPrice,
      shippingPrice: 0,
      totalPrice,
      currency: 'BDT',
      paymentMethod: 'cod',
      status,
    });

  it('is admin only', async () => {
    await api().get(`${USERS}/${userId}`).expect(401);
    await api().get(`${USERS}/${userId}`).set(bearer(token)).expect(403);
  });

  it('finds customers by phone, from the profile or a saved address', async () => {
    await add({ ...home, phone: '01999999999' }).expect(201);
    expect(await search({ search: '+880 1811-111111' })).toEqual([userId]);
    expect(await search({ search: '01999999999' })).toEqual([userId]);
    expect(await search({ search: '01500000000' })).toEqual([]);
  });

  it('filters by role and blocked', async () => {
    expect(await search({ role: 'customer' })).toEqual([userId]);
    expect(await search({ blocked: 'true' })).toEqual([]);
    await api().patch(`${USERS}/${userId}`).set(admin).send({ isBlocked: true }).expect(200);
    expect(await search({ blocked: 'true' })).toEqual([userId]);
    await api().get(ME).set(bearer(token)).expect(403); // a blocked customer is locked out at once
  });

  it('shows one customer with only their own order record', async () => {
    const other = await signInCustomer();
    await makeOrder(userId, 'delivered', 900);
    await makeOrder(userId, 'delivered', 600);
    await makeOrder(userId, 'returned', 500);
    await makeOrder(userId, 'cancelled', 400);
    await makeOrder(userId, 'pending', 300);
    await makeOrder(other.user._id, 'delivered', 7000);

    const { data } = (await api().get(`${USERS}/${userId}`).set(admin).expect(200)).body;
    expect(data.orderStats).toEqual({ total: 5, delivered: 2, deliveredValue: 1500, cancelled: 1, returned: 1 });
    expect(data.recentOrders).toHaveLength(5);
    expect(data).not.toHaveProperty('googleId');
    expect(data).not.toHaveProperty('password');
  });

  it('unknown, deleted or malformed ids', async () => {
    await api().get(`${USERS}/6b0855ac4dff29a56e6d4f62`).set(admin).expect(404);
    await api().get(`${USERS}/nope`).set(admin).expect(400);
    await User.updateOne({ _id: userId }, { isDeleted: true });
    await api().get(`${USERS}/${userId}`).set(admin).expect(404);
  });
});
