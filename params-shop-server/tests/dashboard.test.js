// Admin overview: today's orders & revenue (Dhaka day), orders awaiting confirmation, low-stock variants.
import { beforeEach, describe, expect, it } from 'vitest';
import { Order } from '../src/modules/order/order.model.js';
import { Product } from '../src/modules/product/product.model.js';
import { StoreSettings } from '../src/modules/settings/settings.model.js';
import { startOfShopDay } from '../src/modules/dashboard/dashboard.utils.js';
import { api, bearer, createAdmin, createProduct, signInCustomer } from './helpers.js';

const OVERVIEW = '/api/v1/dashboard/overview';

let admin;
let customer;
let product;

beforeEach(async () => {
  admin = await createAdmin();
  customer = await signInCustomer();
  product = await createProduct(); // variants: stock 5, 2, 0
});

let n = 0;
// An order straight in the database (checkout has its own tests). `createdAt` is written after
// creating, because Mongoose's timestamps would otherwise set it to now.
const makeOrder = async ({ status = 'pending', totalPrice = 1000, quantity = 1, fullName = 'Rahim Uddin', createdAt, paymentMethod = 'cod', paymentStatus = 'unpaid' } = {}) => {
  const order = await Order.create({
    orderNumber: `PS-${10001 + n++}`,
    user: customer.user._id,
    items: [{ product: product._id, variant: product.variants[0]._id, name: product.name, variantTitle: 'S / Black', price: totalPrice, quantity }],
    deliveryAddress: { fullName, phone: '01712345678', district: 'Dhaka', area: 'Mirpur', addressLine: 'House 1' },
    shippingZone: 'inside_dhaka',
    itemsPrice: totalPrice,
    shippingPrice: 0,
    totalPrice,
    currency: 'BDT',
    paymentMethod,
    paymentStatus,
    status,
  });
  if (createdAt) await Order.collection.updateOne({ _id: order._id }, { $set: { createdAt } });
  return order;
};

const getOverview = async () => (await api().get(OVERVIEW).set(bearer(admin.accessToken)).expect(200)).body.data;

describe('startOfShopDay — midnight in Dhaka (UTC+6)', () => {
  it('early morning in Dhaka is still the previous day in UTC', () => {
    // 01:00 Dhaka on 30 Nov = 19:00 UTC on 29 Nov -> Dhaka day began 18:00 UTC on 29 Nov
    expect(startOfShopDay(new Date('2026-11-29T19:00:00Z')).toISOString()).toBe('2026-11-29T18:00:00.000Z');
  });

  it('late evening in Dhaka', () => {
    // 23:30 Dhaka on 30 Nov = 17:30 UTC on 30 Nov -> same Dhaka day, began 18:00 UTC on 29 Nov
    expect(startOfShopDay(new Date('2026-11-30T17:30:00Z')).toISOString()).toBe('2026-11-29T18:00:00.000Z');
  });

  it('exactly midnight in Dhaka starts the new day', () => {
    expect(startOfShopDay(new Date('2026-11-30T18:00:00Z')).toISOString()).toBe('2026-11-30T18:00:00.000Z');
  });
});

describe('GET /dashboard/overview', () => {
  it('is for admins only', async () => {
    await api().get(OVERVIEW).expect(401);
    await api().get(OVERVIEW).set(bearer(customer.accessToken)).expect(403);
  });

  it('works on an empty shop', async () => {
    await Product.deleteMany({});
    const data = await getOverview();
    expect(data.today).toEqual({ orders: 0, revenue: 0 });
    expect(data.awaitingConfirmation).toEqual({ count: 0, orders: [] });
    expect(data.lowStock).toEqual({ threshold: 5, count: 0, variants: [] });
    expect(data.currency).toMatchObject({ code: 'BDT', symbol: '৳' });
    expect(Math.abs(Date.parse(data.generatedAt) - Date.now())).toBeLessThan(5000);
  });

  it("today: counts orders placed since Dhaka midnight, without cancelled / returned ones", async () => {
    await makeOrder({ totalPrice: 1000 });
    await makeOrder({ status: 'confirmed', totalPrice: 2500 });
    await makeOrder({ status: 'cancelled', totalPrice: 9000 });
    await makeOrder({ status: 'returned', totalPrice: 9000 });
    // Placed one minute before today began in Dhaka -> yesterday.
    await makeOrder({ totalPrice: 7000, createdAt: new Date(startOfShopDay().getTime() - 60_000) });

    expect((await getOverview()).today).toEqual({ orders: 2, revenue: 3500 });
  });

  it('awaiting confirmation: all pending orders counted, oldest shown first, max 5', async () => {
    const hour = 60 * 60 * 1000;
    for (let i = 0; i < 6; i++) {
      await makeOrder({ fullName: `Customer ${i}`, quantity: 2, createdAt: new Date(Date.now() - (10 - i) * hour) });
    }
    await makeOrder({ status: 'confirmed' }); // not waiting

    const { awaitingConfirmation } = await getOverview();
    expect(awaitingConfirmation.count).toBe(6);
    expect(awaitingConfirmation.orders).toHaveLength(5);
    expect(awaitingConfirmation.orders[0]).toMatchObject({
      customerName: 'Customer 0', // the oldest
      phone: '01712345678',
      district: 'Dhaka',
      itemCount: 2,
      totalPrice: 1000,
    });
    expect(awaitingConfirmation.orders[0].orderNumber).toMatch(/^PS-/);
  });

  it('awaiting confirmation: leaves out online orders that are not paid yet, includes paid ones', async () => {
    await makeOrder({ paymentMethod: 'online', paymentStatus: 'unpaid' }); // can't be confirmed yet
    await makeOrder({ paymentMethod: 'online', paymentStatus: 'paid', fullName: 'Paid Online' });
    await makeOrder({ fullName: 'Cash Customer' });

    const { awaitingConfirmation } = await getOverview();
    expect(awaitingConfirmation.count).toBe(2);
    expect(awaitingConfirmation.orders.map((o) => o.customerName).sort()).toEqual(['Cash Customer', 'Paid Online']);
  });

  it('low stock: active variants at or below the threshold, emptiest first; inactive ones left out', async () => {
    // product: S/Black 5, M/Black 2, L/White 0 -> with threshold 5 all three are low.
    const hidden = await createProduct({ isActive: false }); // deactivated product: never listed
    const plenty = await createProduct();
    plenty.variants.forEach((v) => { v.stock = 50; });
    plenty.variants[1].stock = 1;
    plenty.variants[1].isActive = false; // deactivated variant: never listed
    await plenty.save();

    let { lowStock } = await getOverview();
    expect(lowStock.threshold).toBe(5);
    expect(lowStock.count).toBe(3);
    expect(lowStock.variants.map((v) => [v.title, v.stock])).toEqual([
      ['L / White', 0],
      ['M / Black', 2],
      ['S / Black', 5],
    ]);
    expect(lowStock.variants[0]).toMatchObject({ productName: product.name, slug: product.slug });
    expect(lowStock.variants.some((v) => v.productId === hidden._id.toString())).toBe(false);

    // The threshold comes from Store Settings.
    await StoreSettings.updateOne({}, { lowStockThreshold: 2 }, { upsert: true });
    ({ lowStock } = await getOverview());
    expect(lowStock.count).toBe(2);
    expect(lowStock.threshold).toBe(2);
  });
});
