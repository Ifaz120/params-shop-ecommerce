// Bulk actions: confirm many orders, show / hide many products.
import { beforeEach, describe, expect, it } from 'vitest';
import { Order } from '../src/modules/order/order.model.js';
import { Product } from '../src/modules/product/product.model.js';
import { api, bearer, createAdmin, createProduct, signInCustomer } from './helpers.js';

const CONFIRM = '/api/v1/orders/bulk-confirm';
const VISIBILITY = '/api/v1/products/bulk-visibility';
const MISSING = '0123456789abcdef01234567';

let admin;
let customer;
beforeEach(async () => {
  admin = await createAdmin();
  customer = await signInCustomer();
});

const post = (url, body) => api().post(url).set(bearer(admin.accessToken)).send(body);

let n = 0;
const makeOrder = (extra = {}) =>
  Order.create({
    orderNumber: `PS-${50001 + n++}`,
    user: customer.user._id,
    items: [{ product: MISSING, variant: MISSING, name: 'Tee', variantTitle: 'M', price: 100, quantity: 1 }],
    deliveryAddress: { fullName: 'Rahim', phone: '01712345678', district: 'Dhaka', area: 'Mirpur', addressLine: 'House 1' },
    shippingZone: 'inside_dhaka',
    itemsPrice: 100, shippingPrice: 0, totalPrice: 100, currency: 'BDT', paymentMethod: 'cod',
    ...extra,
  });
const statuses = async (orders) =>
  Promise.all(orders.map(async (o) => (await Order.findById(o._id)).status));

describe('POST /orders/bulk-confirm', () => {
  it('is for admins only', async () => {
    const order = await makeOrder();
    await api().post(CONFIRM).send({ ids: [order._id] }).expect(401);
    await api().post(CONFIRM).set(bearer(customer.accessToken)).send({ ids: [order._id] }).expect(403);
    expect(await statuses([order])).toEqual(['pending']);
  });

  it('confirms the selected orders, with history, and leaves the others', async () => {
    const [a, b, untouched] = [await makeOrder(), await makeOrder(), await makeOrder()];
    const res = await post(CONFIRM, { ids: [a._id, b._id, a._id] }).expect(200); // a twice
    expect(res.body.data).toEqual({ confirmed: 2, failed: [] });
    expect(await statuses([a, b, untouched])).toEqual(['confirmed', 'confirmed', 'pending']);
    const saved = await Order.findById(a._id);
    expect(saved.confirmedAt).toBeInstanceOf(Date);
    expect(saved.statusHistory.at(-1)).toMatchObject({ status: 'confirmed' });
    expect(String(saved.statusHistory.at(-1).changedBy)).toBe(String(admin.user._id));
  });

  it('reports the ones it cannot confirm and still confirms the rest', async () => {
    const cancelled = await makeOrder({ status: 'cancelled' });
    const unpaid = await makeOrder({ paymentMethod: 'online' });
    const good = await makeOrder();
    const { data } = (await post(CONFIRM, { ids: [cancelled._id, unpaid._id, MISSING, good._id] }).expect(200)).body;
    expect(data.confirmed).toBe(1);
    expect(data.failed.map((f) => f.orderNumber)).toEqual([cancelled.orderNumber, unpaid.orderNumber, null]);
    expect(data.failed[1].reason).toContain('not been paid');
    expect(await statuses([cancelled, unpaid, good])).toEqual(['cancelled', 'pending', 'confirmed']);
  });

  it('rejects an empty, bad or too long list', async () => {
    for (const ids of [[], ['nope'], Array.from({ length: 101 }, () => MISSING)]) await post(CONFIRM, { ids }).expect(400);
  });
});

describe('POST /products/bulk-visibility', () => {
  it('is for admins only', async () => {
    const product = await createProduct();
    await api().post(VISIBILITY).send({ ids: [product._id], isActive: false }).expect(401);
    await api().post(VISIBILITY).set(bearer(customer.accessToken)).send({ ids: [product._id], isActive: false }).expect(403);
    expect((await Product.findById(product._id)).isActive).toBe(true);
  });

  it('hides and shows only the selected products', async () => {
    const [a, b, other] = [await createProduct(), await createProduct(), await createProduct()];
    const active = async () => Promise.all([a, b, other].map(async (p) => (await Product.findById(p._id)).isActive));

    const res = await post(VISIBILITY, { ids: [a._id, b._id], isActive: false }).expect(200);
    expect(res.body.data).toEqual({ matched: 2, isActive: false });
    expect(await active()).toEqual([false, false, true]);
    await api().get(`/api/v1/products/${a.slug}`).expect(404); // gone from the shop

    await post(VISIBILITY, { ids: [a._id], isActive: true }).expect(200);
    expect(await active()).toEqual([true, false, true]);
  });

  it('needs a list and a true / false', async () => {
    const product = await createProduct();
    await post(VISIBILITY, { ids: [], isActive: false }).expect(400);
    await post(VISIBILITY, { ids: [product._id] }).expect(400);
  });
});
