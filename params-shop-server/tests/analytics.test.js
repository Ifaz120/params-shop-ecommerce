// Admin analytics: totals vs the previous period, daily series, breakdowns and customer insights.
import { beforeEach, describe, expect, it } from 'vitest';
import { Order } from '../src/modules/order/order.model.js';
import { DashboardServices } from '../src/modules/dashboard/dashboard.service.js';
import { analyticsRange, DAY, shopDateKey } from '../src/modules/dashboard/dashboard.utils.js';
import { api, bearer, createAdmin, createCategory, createProduct, signInCustomer } from './helpers.js';

const ANALYTICS = '/api/v1/dashboard/analytics';

let admin;
let customer;
let product;

beforeEach(async () => {
  admin = await createAdmin();
  customer = await signInCustomer();
  product = await createProduct();
});

let n = 0;
// An order straight in the database, placed `daysAgo` days before now.
// `lines` = [{ product, price, quantity }]; shipping is added on top of the lines.
const makeOrder = async ({
  daysAgo = 0,
  status = 'pending',
  user = customer.user._id,
  district = 'Dhaka',
  shipping = 0,
  lines = [{ product, price: 1000, quantity: 1 }],
} = {}) => {
  const itemsPrice = lines.reduce((sum, line) => sum + line.price * line.quantity, 0);
  const order = await Order.create({
    orderNumber: `PS-${20001 + n++}`,
    user,
    items: lines.map((line) => ({
      product: line.product._id,
      variant: line.product.variants[0]._id,
      name: line.product.name,
      variantTitle: 'S / Black',
      price: line.price,
      quantity: line.quantity,
    })),
    deliveryAddress: { fullName: 'Rahim Uddin', phone: '01712345678', district, area: 'Mirpur', addressLine: 'House 1' },
    shippingZone: district === 'Dhaka' ? 'inside_dhaka' : 'outside_dhaka',
    itemsPrice,
    shippingPrice: shipping,
    totalPrice: itemsPrice + shipping,
    currency: 'BDT',
    paymentMethod: 'cod',
    status,
  });
  // Written after creating, because Mongoose's timestamps would otherwise set it to now.
  if (daysAgo) {
    await Order.collection.updateOne({ _id: order._id }, { $set: { createdAt: new Date(Date.now() - daysAgo * DAY) } });
  }
  return order;
};

const getAnalytics = async (query = '') =>
  (await api().get(`${ANALYTICS}${query}`).set(bearer(admin.accessToken)).expect(200)).body.data;

describe('analyticsRange', () => {
  it('7 days = today + 6 days before; the previous range stops at the same time of day', () => {
    const now = new Date('2026-11-30T09:00:00Z'); // 15:00 Dhaka on 30 Nov
    const range = analyticsRange(7, now);
    expect(range.from.toISOString()).toBe('2026-11-23T18:00:00.000Z'); // 00:00 Dhaka, 24 Nov
    expect(range.previousFrom.toISOString()).toBe('2026-11-16T18:00:00.000Z'); // 00:00 Dhaka, 17 Nov
    expect(range.previousTo.toISOString()).toBe('2026-11-23T09:00:00.000Z'); // 15:00 Dhaka, 23 Nov
  });

  it('dates are Dhaka dates', () => {
    expect(shopDateKey(new Date('2026-11-29T19:00:00Z'))).toBe('2026-11-30');
  });
});

describe('GET /dashboard/analytics', () => {
  it('is for admins only', async () => {
    await api().get(ANALYTICS).expect(401);
    await api().get(ANALYTICS).set(bearer(customer.accessToken)).expect(403);
  });

  it('accepts 7, 30 (default) and 90 days only', async () => {
    expect((await getAnalytics()).period.days).toBe(30);
    expect((await getAnalytics('?days=7')).series).toHaveLength(7);
    expect((await getAnalytics('?days=90')).series).toHaveLength(90);
    const res = await api().get(`${ANALYTICS}?days=15`).set(bearer(admin.accessToken)).expect(400);
    expect(res.body.errorSources[0].path).toBe('days');
  });

  it('works with no orders', async () => {
    const data = await getAnalytics('?days=7');
    const nothing = { orders: 0, revenue: 0, units: 0, averageOrderValue: 0 };
    expect(data.totals).toEqual(nothing);
    expect(data.previous).toEqual(nothing);
    expect(data.series.every((day) => day.orders === 0 && day.revenue === 0)).toBe(true);
    expect(data.status).toMatchObject({ placed: 0, cancelRate: 0, returnRate: 0 });
    expect(data.topProducts).toEqual([]);
    expect(data.categories).toEqual([]);
    expect(data.districts).toEqual([]);
    expect(data.customers).toEqual({ buyers: 0, newBuyers: 0, returningBuyers: 0, top: [] });
  });

  it('totals and previous period leave out cancelled / returned orders', async () => {
    await makeOrder({ shipping: 70, lines: [{ product, price: 1000, quantity: 2 }] }); // 2070
    await makeOrder({ daysAgo: 3 }); // 1000
    await makeOrder({ status: 'cancelled' });
    await makeOrder({ status: 'returned' });
    await makeOrder({ daysAgo: 8, lines: [{ product, price: 500, quantity: 1 }] }); // previous 7 days
    await makeOrder({ daysAgo: 20 }); // older than both

    const { totals, previous } = await getAnalytics('?days=7');
    expect(totals).toEqual({ orders: 2, revenue: 3070, units: 3, averageOrderValue: 1535 });
    expect(previous).toEqual({ orders: 1, revenue: 500, units: 1, averageOrderValue: 500 });
  });

  it('series: one point per day, oldest first, today last', async () => {
    await makeOrder();
    await makeOrder();
    await makeOrder({ daysAgo: 2 });

    const { series } = await getAnalytics('?days=7');
    expect(series.at(-1)).toEqual({ date: shopDateKey(new Date()), orders: 2, revenue: 2000 });
    expect(series.at(-3)).toMatchObject({ orders: 1, revenue: 1000 });
    expect(series.at(-2)).toMatchObject({ orders: 0, revenue: 0 });
    expect(series[0].date < series[1].date).toBe(true);
  });

  it('series: an order after midnight in Dhaka belongs to the new day, although UTC is still on the old one', async () => {
    const order = await makeOrder();
    // 19:00 UTC on 29 Nov = 01:00 on 30 Nov in Dhaka.
    await Order.collection.updateOne({ _id: order._id }, { $set: { createdAt: new Date('2026-11-29T19:00:00Z') } });

    // The service takes "now", so this test gives the same result at any time of day.
    const { series } = await DashboardServices.getAnalytics(7, new Date('2026-11-30T09:00:00Z'));
    expect(series.at(-1)).toEqual({ date: '2026-11-30', orders: 1, revenue: 1000 });
    expect(series.at(-2)).toEqual({ date: '2026-11-29', orders: 0, revenue: 0 });
  });

  it('status counts and rates', async () => {
    for (const status of ['pending', 'delivered', 'delivered', 'delivered', 'returned', 'cancelled']) {
      await makeOrder({ status });
    }
    const { status } = await getAnalytics();
    expect(status.placed).toBe(6);
    expect(status.counts).toEqual({ pending: 1, confirmed: 0, shipped: 0, delivered: 3, cancelled: 1, returned: 1 });
    expect(status.cancelRate).toBe(16.7); // 1 of 6 placed
    expect(status.returnRate).toBe(25); // 1 of 4 that reached an end
  });

  it('best sellers, top-level categories and districts', async () => {
    const men = await createCategory({ name: 'Men' });
    const clothing = await createCategory({ name: 'Clothing', parent: men._id });
    const shirts = await createCategory({ name: 'Shirts', parent: clothing._id });
    const watches = await createCategory({ name: 'Watches' });
    const shirt = await createProduct({ category: shirts._id });
    const jacket = await createProduct({ category: clothing._id });
    const watch = await createProduct({ category: watches._id });

    await makeOrder({ shipping: 70, lines: [{ product: shirt, price: 900, quantity: 2 }, { product: watch, price: 5000, quantity: 1 }] });
    await makeOrder({ district: 'Sylhet', lines: [{ product: jacket, price: 2000, quantity: 1 }] });
    await makeOrder({ status: 'cancelled', lines: [{ product: watch, price: 5000, quantity: 9 }] });

    const data = await getAnalytics();
    expect(data.topProducts.map((p) => [p.name, p.quantity, p.revenue])).toEqual([
      [watch.name, 1, 5000],
      [jacket.name, 1, 2000],
      [shirt.name, 2, 1800],
    ]);
    // Shirts and jacket both roll up to "Men". Delivery fees are not part of product sales.
    expect(data.categories.map((c) => [c.name, c.quantity, c.revenue])).toEqual([
      ['Watches', 1, 5000],
      ['Men', 3, 3800],
    ]);
    expect(data.districts).toEqual([
      { district: 'Dhaka', orders: 1, revenue: 6870 },
      { district: 'Sylhet', orders: 1, revenue: 2000 },
    ]);
  });

  it('lists at most 5 best sellers but counts every product in categories', async () => {
    const category = await createCategory({ name: 'Shoes' });
    const lines = [];
    for (let i = 0; i < 7; i++) {
      lines.push({ product: await createProduct({ category: category._id }), price: 100, quantity: 1 });
    }
    await makeOrder({ lines });

    const data = await getAnalytics();
    expect(data.topProducts).toHaveLength(5);
    expect(data.categories).toMatchObject([{ name: 'Shoes', quantity: 7, revenue: 700 }]);
  });

  it('customers: new vs returning, biggest spenders first', async () => {
    const regular = await signInCustomer({ name: 'Regular' });
    const fresh = await signInCustomer({ name: 'Fresh' });
    const cancelledBefore = await signInCustomer({ name: 'Cancelled Before' });

    await makeOrder({ user: regular.user._id, daysAgo: 40 });
    await makeOrder({ user: regular.user._id });
    await makeOrder({ user: fresh.user._id, lines: [{ product, price: 3000, quantity: 1 }] });
    await makeOrder({ user: fresh.user._id });
    // An earlier CANCELLED order never was a purchase.
    await makeOrder({ user: cancelledBefore.user._id, daysAgo: 40, status: 'cancelled' });
    await makeOrder({ user: cancelledBefore.user._id, lines: [{ product, price: 500, quantity: 1 }] });

    const { customers } = await getAnalytics('?days=30');
    expect(customers).toMatchObject({ buyers: 3, newBuyers: 2, returningBuyers: 1 });
    expect(customers.top.map((c) => [c.name, c.orders, c.spent])).toEqual([
      ['Fresh', 2, 4000],
      ['Regular', 1, 1000],
      ['Cancelled Before', 1, 500],
    ]);
  });
});
