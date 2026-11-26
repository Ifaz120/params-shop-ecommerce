// Order module: checkout from the cart, stock per variant, Order Numbers, shipping zones,
// statuses with history, courier details.
import { beforeEach, describe, expect, it } from 'vitest';
import { Product } from '../src/modules/product/product.model.js';
import { Order } from '../src/modules/order/order.model.js';
import { Cart } from '../src/modules/cart/cart.model.js';
import { StoreSettings } from '../src/modules/settings/settings.model.js';
import { api, bearer, createAdmin, createProduct, signInCustomer } from './helpers.js';

const ORDERS = '/api/v1/orders';

let customer; // { user, accessToken }
let admin;
let product;
let small; // S / Black — 900, stock 5
let medium; // M / Black — 750 (sale), stock 2

beforeEach(async () => {
  customer = await signInCustomer();
  admin = await createAdmin();
  product = await createProduct();
  [small, medium] = product.variants;
});

const dhakaAddress = (overrides = {}) => ({
  fullName: 'Rahim Uddin',
  phone: '01712345678',
  district: 'Dhaka',
  area: 'Mirpur',
  addressLine: 'House 12, Road 3, Section 10',
  ...overrides,
});

const addToCart = (token, variant, quantity) =>
  api()
    .post('/api/v1/cart/items')
    .set(bearer(token))
    .send({ productId: product._id.toString(), variantId: variant._id.toString(), quantity })
    .expect(200);

const checkout = (token, body = {}) =>
  api()
    .post(ORDERS)
    .set(bearer(token))
    .send({ deliveryAddress: dhakaAddress(), paymentMethod: 'cod', ...body });

// Fill the cart and place an order; returns the created order.
const placeOrder = async (token = customer.accessToken, lines = [[small, 1]], body = {}) => {
  for (const [variant, quantity] of lines) await addToCart(token, variant, quantity);
  return (await checkout(token, body).expect(201)).body.data;
};

const variantStock = async (variant) => (await Product.findById(product._id)).variants.id(variant._id).stock;
const setStatus = (orderId, body) =>
  api().patch(`${ORDERS}/${orderId}/status`).set(bearer(admin.accessToken)).send(body);

describe('POST /orders — checkout', () => {
  it('turns the cart into an order with snapshots, Order Number, shipping and history', async () => {
    const order = await placeOrder(customer.accessToken, [[small, 1], [medium, 2]]);

    expect(order.orderNumber).toBe('PS-10001');
    expect(order.items).toEqual([
      expect.objectContaining({ variant: small._id.toString(), name: product.name, variantTitle: 'S / Black', price: 900, quantity: 1 }),
      expect.objectContaining({ variant: medium._id.toString(), variantTitle: 'M / Black', price: 750, quantity: 2 }),
    ]);
    expect(order).toMatchObject({
      itemsPrice: 900 + 1500,
      shippingZone: 'inside_dhaka',
      shippingPrice: 70,
      totalPrice: 2470,
      currency: 'BDT',
      status: 'pending',
      paymentStatus: 'unpaid',
      deliveryAddress: { district: 'Dhaka', phone: '01712345678', note: null },
    });
    expect(order.statusHistory).toEqual([expect.objectContaining({ status: 'pending', note: null })]);
    expect(order.statusHistory[0].changedBy).toBeUndefined(); // customers don't see who changed what
  });

  it('takes the stock from the exact variants, marks them ordered and empties the cart', async () => {
    await placeOrder(customer.accessToken, [[small, 1], [medium, 2]]);

    const saved = await Product.findById(product._id);
    expect(saved.variants.map((v) => [v.stock, v.hasBeenOrdered])).toEqual([
      [4, true],
      [0, true],
      [0, false], // L / White untouched
    ]);
    expect((await Cart.findOne({ user: customer.user._id })).items).toHaveLength(0);
  });

  it('numbers orders one after another', async () => {
    const first = await placeOrder();
    const second = await placeOrder();
    expect([first.orderNumber, second.orderNumber]).toEqual(['PS-10001', 'PS-10002']);
  });

  it('charges the outside-Dhaka fee for other districts', async () => {
    const order = await placeOrder(customer.accessToken, [[small, 1]], {
      deliveryAddress: dhakaAddress({ district: 'Sylhet', area: 'Zindabazar' }),
    });
    expect(order).toMatchObject({ shippingZone: 'outside_dhaka', shippingPrice: 130, totalPrice: 1030 });
  });

  it('uses the fees, free-shipping threshold, prefix and currency from Store Settings', async () => {
    await StoreSettings.create({
      orderNumberPrefix: 'RF',
      shipping: { insideDhakaFee: 60, outsideDhakaFee: 120, freeShippingThreshold: 1500 },
    });

    const cheap = await placeOrder(customer.accessToken, [[small, 1]]); // 900 < 1500
    expect(cheap).toMatchObject({ orderNumber: 'RF-10001', shippingPrice: 60 });

    const big = await placeOrder(customer.accessToken, [[small, 2]]); // 1800 >= 1500
    expect(big).toMatchObject({ shippingPrice: 0, totalPrice: 1800 });
  });

  it('ignores prices and fees sent by the client', async () => {
    await addToCart(customer.accessToken, small, 1);
    const res = await checkout(customer.accessToken, { itemsPrice: 1, shippingPrice: 0, totalPrice: 1, items: [] }).expect(201);
    expect(res.body.data).toMatchObject({ itemsPrice: 900, shippingPrice: 70, totalPrice: 970 });
  });

  it('normalises the phone number and rejects bad addresses', async () => {
    await addToCart(customer.accessToken, small, 1);
    const bad = await checkout(customer.accessToken, {
      deliveryAddress: dhakaAddress({ phone: '12345', district: 'Dhaka City' }),
    }).expect(400);
    expect(bad.body.errorSources.map((e) => e.path)).toEqual(
      expect.arrayContaining(['deliveryAddress.phone', 'deliveryAddress.district']),
    );

    const ok = await checkout(customer.accessToken, { deliveryAddress: dhakaAddress({ phone: '+880 1812-345678' }) }).expect(201);
    expect(ok.body.data.deliveryAddress.phone).toBe('01812345678');
  });

  it('refuses an empty cart', async () => {
    const res = await checkout(customer.accessToken).expect(400);
    expect(res.body.message).toBe('Your cart is empty');
  });

  it('refuses a cart with a line issue and takes no stock', async () => {
    await addToCart(customer.accessToken, small, 1);
    await addToCart(customer.accessToken, medium, 2);
    await Product.updateOne({ _id: product._id, 'variants._id': medium._id }, { $set: { 'variants.$.stock': 1 } });

    await checkout(customer.accessToken).expect(400);
    expect(await variantStock(small)).toBe(5);
    expect(await Order.countDocuments()).toBe(0);
  });

  it('lets only one of two customers buy the last items, and gives back partial stock', async () => {
    // A wants S×1 + M×2, B wants M×2. Only 2 M exist, so exactly one of them can win.
    const other = await signInCustomer();
    await addToCart(customer.accessToken, small, 1);
    await addToCart(customer.accessToken, medium, 2);
    await addToCart(other.accessToken, medium, 2);

    const results = await Promise.all([checkout(customer.accessToken), checkout(other.accessToken)]);
    const statuses = results.map((r) => r.status).sort();
    expect(statuses).toEqual([201, 409]);

    const aWon = results[0].status === 201;
    expect(await variantStock(medium)).toBe(0); // never negative
    expect(await variantStock(small)).toBe(aWon ? 4 : 5); // A's S was given back if A lost
    expect(await Order.countDocuments()).toBe(1);
  });

  it('turns one cart into one order, even when checkout is sent twice at once (double click, two tabs)', async () => {
    await addToCart(customer.accessToken, small, 1);
    const results = await Promise.all([checkout(customer.accessToken), checkout(customer.accessToken)]);

    expect(results.map((r) => r.status).sort()).toEqual([201, 409]);
    expect(await Order.countDocuments()).toBe(1);
    expect(await variantStock(small)).toBe(4); // taken once
  });

  it('releases the checkout lock when an order fails, so the next try works', async () => {
    await addToCart(customer.accessToken, small, 1);
    await Product.updateOne({ _id: product._id, 'variants._id': small._id }, { $set: { 'variants.$.stock': 0 } });
    await checkout(customer.accessToken).expect(400);

    await Product.updateOne({ _id: product._id, 'variants._id': small._id }, { $set: { 'variants.$.stock': 5 } });
    await checkout(customer.accessToken).expect(201);
  });

  it('ignores a checkout lock left behind by a crash once it has expired', async () => {
    await addToCart(customer.accessToken, small, 1);
    await Cart.updateOne({}, { $set: { checkoutLockedUntil: new Date(Date.now() + 60_000) } });
    await checkout(customer.accessToken).expect(409);

    await Cart.updateOne({}, { $set: { checkoutLockedUntil: new Date(Date.now() - 1) } });
    await checkout(customer.accessToken).expect(201);
  });

  it('gives every order a different number, even at the same moment', async () => {
    await Product.updateOne({ _id: product._id, 'variants._id': small._id }, { $set: { 'variants.$.stock': 100 } });
    const customers = await Promise.all(Array.from({ length: 5 }, () => signInCustomer()));
    for (const c of customers) await addToCart(c.accessToken, small, 1);

    const results = await Promise.all(customers.map((c) => checkout(c.accessToken).expect(201)));
    const numbers = results.map((r) => r.body.data.orderNumber);
    expect(new Set(numbers).size).toBe(5);
  });
});

describe('reading orders', () => {
  it('lists my orders newest first, only mine', async () => {
    const first = await placeOrder();
    const second = await placeOrder();
    const other = await signInCustomer();
    await placeOrder(other.accessToken);

    const res = await api().get(`${ORDERS}/my-orders`).set(bearer(customer.accessToken)).expect(200);
    expect(res.body.data.map((o) => o.orderNumber)).toEqual([second.orderNumber, first.orderNumber]);
  });

  it("hides another customer's order (404) but shows admins everything", async () => {
    const order = await placeOrder();
    const other = await signInCustomer();
    await api().get(`${ORDERS}/${order._id}`).set(bearer(other.accessToken)).expect(404);

    const res = await api().get(`${ORDERS}/${order._id}`).set(bearer(admin.accessToken)).expect(200);
    expect(res.body.data.statusHistory[0].changedBy).toMatchObject({ name: 'Test Customer', role: 'customer' });
  });

  it('lets admins filter by status and search by Order Number or phone', async () => {
    const first = await placeOrder();
    await placeOrder(customer.accessToken, [[small, 1]], { deliveryAddress: dhakaAddress({ phone: '01999888777' }) });
    await setStatus(first._id, { status: 'confirmed' }).expect(200);

    const list = (query) => api().get(`${ORDERS}?${query}`).set(bearer(admin.accessToken)).expect(200);
    expect((await list('status=confirmed')).body.meta.total).toBe(1);
    expect((await list('search=ps-10002')).body.data[0].orderNumber).toBe('PS-10002');
    expect((await list('search=01999')).body.data[0].orderNumber).toBe('PS-10002');
  });

  it('keeps admin routes away from customers', async () => {
    const order = await placeOrder();
    await api().get(ORDERS).set(bearer(customer.accessToken)).expect(403);
    await api().patch(`${ORDERS}/${order._id}/status`).set(bearer(customer.accessToken)).send({ status: 'confirmed' }).expect(403);
  });
});

describe('customer cancellation', () => {
  it('cancels a pending order, restores stock and records the reason', async () => {
    const order = await placeOrder(customer.accessToken, [[medium, 2]]);
    const res = await api()
      .patch(`${ORDERS}/${order._id}/cancel`)
      .set(bearer(customer.accessToken))
      .send({ reason: 'Ordered the wrong size' })
      .expect(200);

    expect(res.body.data.status).toBe('cancelled');
    expect(res.body.data.cancelledAt).toEqual(expect.any(String));
    expect(res.body.data.statusHistory.at(-1)).toMatchObject({ status: 'cancelled', note: 'Ordered the wrong size' });
    expect(await variantStock(medium)).toBe(2);
  });

  it('works without a body', async () => {
    const order = await placeOrder();
    await api().patch(`${ORDERS}/${order._id}/cancel`).set(bearer(customer.accessToken)).expect(200);
  });

  it('refuses once the shop has confirmed the order', async () => {
    const order = await placeOrder();
    await setStatus(order._id, { status: 'confirmed' }).expect(200);
    await api().patch(`${ORDERS}/${order._id}/cancel`).set(bearer(customer.accessToken)).expect(400);
  });

  it('restores stock only once when cancelled twice at the same moment', async () => {
    const order = await placeOrder(customer.accessToken, [[small, 3]]);
    const cancel = () => api().patch(`${ORDERS}/${order._id}/cancel`).set(bearer(customer.accessToken));

    const results = await Promise.all([cancel(), cancel(), setStatus(order._id, { status: 'cancelled' })]);
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(await variantStock(small)).toBe(5);
  });
});

describe('admin status flow', () => {
  it('confirms, ships with courier details, delivers — COD becomes paid', async () => {
    const order = await placeOrder();

    await setStatus(order._id, { status: 'confirmed', note: 'Confirmed by phone' }).expect(200);
    await setStatus(order._id, { status: 'shipped', courier: 'Pathao', trackingNumber: 'PTH-998877' }).expect(200);
    const res = await setStatus(order._id, { status: 'delivered' }).expect(200);

    const done = res.body.data;
    expect(done).toMatchObject({
      status: 'delivered',
      paymentStatus: 'paid',
      shipment: { courier: 'Pathao', trackingNumber: 'PTH-998877' },
    });
    for (const field of ['confirmedAt', 'shippedAt', 'deliveredAt', 'paidAt']) expect(done[field]).toEqual(expect.any(String));
    expect(done.statusHistory.map((h) => [h.status, h.note])).toEqual([
      ['pending', null],
      ['confirmed', 'Confirmed by phone'],
      ['shipped', null],
      ['delivered', null],
    ]);
    expect(done.statusHistory[1].changedBy).toBe(admin.user._id);
  });

  it('marks a refused parcel as returned and puts the stock back (still unpaid)', async () => {
    const order = await placeOrder(customer.accessToken, [[medium, 2]]);
    await setStatus(order._id, { status: 'confirmed' }).expect(200);
    await setStatus(order._id, { status: 'shipped' }).expect(200);
    expect(await variantStock(medium)).toBe(0);

    const res = await setStatus(order._id, { status: 'returned', note: 'Customer refused at the door' }).expect(200);
    expect(res.body.data).toMatchObject({ status: 'returned', paymentStatus: 'unpaid' });
    expect(await variantStock(medium)).toBe(2);
  });

  it.each([
    ['pending', 'shipped'],
    ['pending', 'delivered'],
    ['pending', 'returned'],
    ['confirmed', 'returned'],
  ])('refuses to jump from %s to %s', async (from, to) => {
    const order = await placeOrder();
    if (from === 'confirmed') await setStatus(order._id, { status: 'confirmed' }).expect(200);
    await setStatus(order._id, { status: to }).expect(400);
  });

  it('treats delivered, cancelled and returned as final', async () => {
    const order = await placeOrder();
    await setStatus(order._id, { status: 'cancelled' }).expect(200);
    await setStatus(order._id, { status: 'confirmed' }).expect(400);
  });

  it('only accepts courier details when marking shipped', async () => {
    const order = await placeOrder();
    await setStatus(order._id, { status: 'confirmed', courier: 'Pathao' }).expect(400);
  });

  it('does not confirm an unpaid online order', async () => {
    const order = await placeOrder(customer.accessToken, [[small, 1]], { paymentMethod: 'online' });
    const res = await setStatus(order._id, { status: 'confirmed' }).expect(400);
    expect(res.body.message).toBe('This online order has not been paid yet');
  });
});

describe('PATCH /orders/:id/shipment', () => {
  const patchShipment = (orderId, body) =>
    api().patch(`${ORDERS}/${orderId}/shipment`).set(bearer(admin.accessToken)).send(body);

  it('adds or corrects courier details once the order is confirmed', async () => {
    const order = await placeOrder();
    await patchShipment(order._id, { courier: 'Steadfast' }).expect(400); // still pending

    await setStatus(order._id, { status: 'confirmed' }).expect(200);
    await patchShipment(order._id, { courier: 'Steadfast' }).expect(200);
    const res = await patchShipment(order._id, { trackingNumber: 'SF-123' }).expect(200);
    expect(res.body.data.shipment).toEqual({ courier: 'Steadfast', trackingNumber: 'SF-123' });
  });

  it('needs at least one field', async () => {
    const order = await placeOrder();
    await patchShipment(order._id, {}).expect(400);
  });
});

describe('saved addresses use the same Delivery Address shape', () => {
  it('saves a Bangladeshi address and rejects the old city/country shape', async () => {
    const add = (body) => api().post('/api/v1/users/me/addresses').set(bearer(customer.accessToken)).send(body);

    const res = await add(dhakaAddress({ phone: '8801712345678', note: 'Near the mosque' })).expect(201);
    expect(res.body.data[0]).toMatchObject({ district: 'Dhaka', phone: '01712345678', note: 'Near the mosque', isDefault: true });

    await add({ fullName: 'Rahim', phone: '01712345678', addressLine: 'House 1', city: 'Dhaka', country: 'Bangladesh' }).expect(400);
  });
});
