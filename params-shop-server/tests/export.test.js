// CSV export of orders, products and customers.
import { beforeEach, describe, expect, it } from 'vitest';
import { Order } from '../src/modules/order/order.model.js';
import { shopDateTime, toCsv } from '../src/modules/export/export.utils.js';
import { api, bearer, createAdmin, createCategory, createProduct, signInCustomer } from './helpers.js';

let admin;
beforeEach(async () => {
  admin = await createAdmin();
});

const download = async (name) =>
  (await api().get(`/api/v1/exports/${name}`).set(bearer(admin.accessToken)).expect(200)).body.data;
// The lines of a file without the BOM and the final line break.
const lines = (csv) => csv.slice(1).trimEnd().split('\r\n');

let n = 0;
const makeOrder = (user, product, { status = 'pending', fullName = 'Rahim Uddin', totalPrice = 1000, courier = null, trackingNumber = null } = {}) =>
  Order.create({
    orderNumber: `PS-${30001 + n++}`,
    user: user.user._id,
    items: [{ product: product._id, variant: product.variants[0]._id, name: product.name, variantTitle: 'S / Black', price: 500, quantity: 2 }],
    deliveryAddress: { fullName, phone: '01712345678', district: 'Dhaka', area: 'Mirpur', addressLine: 'House 1, Road 2' },
    shippingZone: 'inside_dhaka',
    itemsPrice: totalPrice,
    shippingPrice: 0,
    totalPrice,
    currency: 'BDT',
    paymentMethod: 'cod',
    status,
    shipment: { courier, trackingNumber },
  });

describe('toCsv', () => {
  const one = (value) => lines(toCsv([['A', (v) => v]], [value]))[1];

  it('starts with a BOM and ends lines with CRLF', () => {
    expect(toCsv([['A', (v) => v]], ['বাংলা'])).toBe('﻿A\r\nবাংলা\r\n');
  });

  it('quotes commas, quotes and line breaks', () => {
    expect(one('a,b')).toBe('"a,b"');
    expect(one('say "hi"')).toBe('"say ""hi"""');
    expect(toCsv([['A', (v) => v]], ['two\nlines'])).toContain('"two\nlines"');
  });

  it('never lets text become a formula', () => {
    for (const bad of ['=1+1', '+8801712345678', '-2', '@SUM(A1)', '\tx']) {
      expect(one(bad).replace(/^"/, '').startsWith("'")).toBe(true);
    }
  });

  it('keeps phone and long tracking numbers as text, and real numbers as numbers', () => {
    expect(one('01712345678')).toBe('"=""01712345678"""');
    expect(one('123456789012345')).toBe('"=""123456789012345"""');
    expect(one(1500)).toBe('1500');
    expect(one(0)).toBe('0');
    expect(toCsv([['A', (v) => v]], [null])).toBe('\uFEFFA\r\n\r\n'); // an empty cell
  });

  it('dates are Dhaka time', () => {
    expect(shopDateTime(new Date('2026-11-29T19:05:00Z'))).toBe('2026-11-30 01:05');
  });
});

describe('GET /exports/*', () => {
  it('is for admins only', async () => {
    const customer = await signInCustomer();
    for (const name of ['orders', 'products', 'customers']) {
      await api().get(`/api/v1/exports/${name}`).expect(401);
      await api().get(`/api/v1/exports/${name}`).set(bearer(customer.accessToken)).expect(403);
    }
  });

  it('gives only the heading row for an empty shop', async () => {
    for (const name of ['orders', 'products', 'customers']) {
      const data = await download(name);
      expect(data.count).toBe(0);
      expect(lines(data.csv)).toHaveLength(1);
      expect(data.filename).toMatch(new RegExp(`^${name}-\\d{4}-\\d{2}-\\d{2}\\.csv$`));
    }
  });

  it('orders: every order (more than a list page), with address, items and money', async () => {
    const customer = await signInCustomer();
    const product = await createProduct({ name: 'Tee', slug: 'tee' });
    for (let i = 0; i < 25; i++) await makeOrder(customer, product);
    await makeOrder(customer, product, { status: 'cancelled', fullName: '=HYPERLINK("x")' });

    const data = await download('orders');
    expect(data.count).toBe(26);
    const [heading, newest] = lines(data.csv);
    expect(heading.startsWith('Order number,Placed,Status,Name,Phone')).toBe(true);
    expect(newest).toContain('cancelled');
    expect(newest).toContain(`"'=HYPERLINK(""x"")"`);
    expect(newest).toContain('"House 1, Road 2",2 x Tee (S / Black),2,1000,0,1000,cod,unpaid,,');
    expect(newest).toContain(customer.user.email);
  });

  it('products: one row per variant, hidden products included', async () => {
    const category = await createCategory({ name: 'Shirts' });
    await createProduct({ name: 'Tee', slug: 'tee', category: category._id, isActive: false });

    const data = await download('products');
    expect(data.count).toBe(3);
    expect(lines(data.csv)[2]).toBe('Tee,Shirts,,M / Black,,900,750,2,No,Yes');
  });

  it('customers: no admins; cancelled orders do not count as bought', async () => {
    const buyer = await signInCustomer({ name: 'Buyer', phone: '01712345678' });
    const product = await createProduct();
    await makeOrder(buyer, product, { totalPrice: 700 });
    await makeOrder(buyer, product, { totalPrice: 300, status: 'delivered' });
    await makeOrder(buyer, product, { totalPrice: 9000, status: 'cancelled' });

    const data = await download('customers');
    expect(data.count).toBe(1);
    expect(lines(data.csv)[1]).toMatch(/^Buyer,.*,"=""01712345678""",[\d: -]+,2,1000,No$/);
    expect(data.csv).not.toContain('Test Admin');
    expect(data.csv).not.toContain('password');
  });
});
