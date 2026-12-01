// Inventory: every variant's stock in one list, its views, and the safe quick edit.
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { Order } from '../src/modules/order/order.model.js';
import { Product } from '../src/modules/product/product.model.js';
import { api, bearer, createAdmin, createProduct, signInCustomer } from './helpers.js';

const URL = '/api/v1/inventory';
const DAY = 24 * 60 * 60 * 1000;

let admin;
let customer;
beforeEach(async () => {
  admin = await createAdmin();
  customer = await signInCustomer();
});

const list = async (query = '') => (await api().get(`${URL}${query}`).set(bearer(admin.accessToken)).expect(200)).body;
const save = (variantId, body) => api().patch(`${URL}/${variantId}`).set(bearer(admin.accessToken)).send(body);
const age = (product, days) =>
  Product.collection.updateOne({ _id: product._id }, { $set: { createdAt: new Date(Date.now() - days * DAY) } });

let n = 0;
const sell = async (product, index, quantity, { status = 'delivered', daysAgo = 0 } = {}) => {
  const order = await Order.create({
    orderNumber: `PS-${40001 + n++}`,
    user: customer.user._id,
    items: [{ product: product._id, variant: product.variants[index]._id, name: product.name, variantTitle: 'x', price: 100, quantity }],
    deliveryAddress: { fullName: 'Rahim', phone: '01712345678', district: 'Dhaka', area: 'Mirpur', addressLine: 'House 1' },
    shippingZone: 'inside_dhaka',
    itemsPrice: 100, shippingPrice: 0, totalPrice: 100, currency: 'BDT', paymentMethod: 'cod', status,
  });
  if (daysAgo) await Order.collection.updateOne({ _id: order._id }, { $set: { createdAt: new Date(Date.now() - daysAgo * DAY) } });
};

describe('GET /inventory', () => {
  it('is for admins only', async () => {
    await api().get(URL).expect(401);
    await api().get(URL).set(bearer(customer.accessToken)).expect(403);
  });

  it('lists every variant, emptiest first, hidden ones marked', async () => {
    const product = await createProduct({ images: ['https://example.com/a.jpg'] }); // stock 5, 2, 0
    await createProduct({ isActive: false });

    const { data, meta } = await list();
    expect(meta).toMatchObject({ total: 6, page: 1 });
    expect(data.variants.map((v) => v.stock)).toEqual([0, 0, 2, 2, 5, 5]);
    expect(data.variants.filter((v) => !v.onSale)).toHaveLength(3);
    expect(data.variants.find((v) => v.productId === String(product._id) && v.stock === 2)).toMatchObject({
      title: 'M / Black', price: 750, image: 'https://example.com/a.jpg', sold: 0,
    });
  });

  it('low and out count only what is on sale', async () => {
    await createProduct();
    await createProduct({ isActive: false });
    const { data } = await list('?view=out');
    expect(data.counts).toMatchObject({ all: 6, low: 3, out: 1 });
    expect(data.variants.map((v) => v.title)).toEqual(['L / White']);
  });

  it('sold = units in the last 30 days without cancelled orders', async () => {
    const product = await createProduct();
    await sell(product, 0, 2);
    await sell(product, 0, 3, { status: 'pending' });
    await sell(product, 0, 9, { status: 'cancelled' });
    await sell(product, 0, 9, { daysAgo: 40 });
    const { data } = await list();
    expect(data.variants.find((v) => v.title === 'S / Black').sold).toBe(5);
  });

  it('unsold: in stock, nothing sold in 30 days, and not newly added', async () => {
    const old = await createProduct({ name: 'Old', slug: 'old' }); // stock 5, 2, 0
    await createProduct({ name: 'New', slug: 'new' });
    await age(old, 60);
    await sell(old, 0, 1);

    const { data } = await list('?view=unsold');
    // S / Black sold, L / White has nothing to sell, "New" is too new.
    expect(data.variants.map((v) => [v.productName, v.title])).toEqual([['Old', 'M / Black']]);
    expect(data.counts.unsold).toBe(1);
  });

  it('searches by name or SKU, and pages', async () => {
    await createProduct({ name: 'Alpha Shirt', slug: 'alpha' });
    await createProduct({
      name: 'Beta', slug: 'beta', options: [], variants: [{ values: [], sku: 'BT-1', price: 100, stock: 9 }],
    });
    expect((await list('?search=alpha')).meta.total).toBe(3);
    expect((await list('?search=bt-1')).data.variants.map((v) => v.productName)).toEqual(['Beta']);
    const page2 = await list('?limit=3&page=2');
    expect(page2.meta).toMatchObject({ total: 4, totalPages: 2 });
    expect(page2.data.variants).toHaveLength(1);
    await api().get(`${URL}?view=nope`).set(bearer(admin.accessToken)).expect(400);
  });
});

describe('PATCH /inventory/:variantId', () => {
  let product;
  let variant;
  beforeEach(async () => {
    product = await createProduct();
    variant = product.variants[0]; // stock 5
  });
  const stocks = async () => (await Product.findById(product._id)).variants.map((v) => v.stock);

  it('is for admins only', async () => {
    await api().patch(`${URL}/${variant._id}`).send({ stock: 1, expectedStock: 5 }).expect(401);
    await api().patch(`${URL}/${variant._id}`).set(bearer(customer.accessToken)).send({ stock: 1, expectedStock: 5 }).expect(403);
  });

  it('changes only that variant', async () => {
    await save(variant._id, { stock: 12, expectedStock: 5 }).expect(200);
    expect(await stocks()).toEqual([12, 2, 0]);
  });

  it('refuses when the stock changed meanwhile, and keeps it', async () => {
    await Product.updateOne({ 'variants._id': variant._id }, { $inc: { 'variants.$.stock': -1 } }); // a sale
    const res = await save(variant._id, { stock: 12, expectedStock: 5 }).expect(409);
    expect(res.body.message).toContain('changed to 4');
    expect(await stocks()).toEqual([4, 2, 0]);
  });

  it('the expected number must belong to THIS variant, not another one of the product', async () => {
    await save(variant._id, { stock: 12, expectedStock: 2 }).expect(409); // 2 is M / Black
    expect(await stocks()).toEqual([5, 2, 0]);
  });

  it('rejects bad numbers and unknown variants', async () => {
    for (const stock of [-1, 1.5, 2_000_000, '3']) await save(variant._id, { stock, expectedStock: 5 }).expect(400);
    await save(variant._id, { stock: 1 }).expect(400);
    await save('0123456789abcdef01234567', { stock: 1, expectedStock: 0 }).expect(404);
    expect(await stocks()).toEqual([5, 2, 0]);
  });
});

// The product edit page saves stock through the variant endpoint, which has the same protection.
describe('PATCH /products/:id/variants/:variantId with expectedStock', () => {
  let product;
  let url;
  beforeEach(async () => {
    product = await createProduct(); // S / Black has 5
    url = `/api/v1/products/${product._id}/variants/${product.variants[0]._id}`;
  });
  const patch = (body) => api().patch(url).set(bearer(admin.accessToken)).send(body);
  const sale = () => Product.updateOne({ 'variants._id': product.variants[0]._id }, { $inc: { 'variants.$.stock': -1 } });
  const saved = async () => (await Product.findById(product._id)).variants[0];

  it('saves when the stock is still what the admin saw', async () => {
    await patch({ stock: 20, expectedStock: 5 }).expect(200);
    expect((await saved()).stock).toBe(20);
  });

  it('refuses the whole change when a sale happened meanwhile', async () => {
    await sale();
    const res = await patch({ stock: 20, price: 950, expectedStock: 5 }).expect(409);
    expect(res.body.message).toContain('changed to 4');
    expect(await saved()).toMatchObject({ stock: 4, price: 900 });
  });

  it('refuses a sale that lands between reading and saving', async () => {
    const original = Product.prototype.save;
    const spy = vi.spyOn(Product.prototype, 'save').mockImplementationOnce(async function (...args) {
      await sale();
      return original.apply(this, args);
    });
    await patch({ stock: 20, expectedStock: 5 }).expect(409);
    spy.mockRestore();
    expect((await saved()).stock).toBe(4);
  });

  it('changing only the price leaves a new stock number alone', async () => {
    await sale();
    await patch({ price: 950 }).expect(200);
    expect(await saved()).toMatchObject({ stock: 4, price: 950 });
  });
});
