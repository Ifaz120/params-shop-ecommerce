// Online payment, step 36a: starting a payment. SSLCommerz itself is faked (fetch): no test reaches the real gateway.
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { Order } from '../src/modules/order/order.model.js';
import { Payment } from '../src/modules/payment/payment.model.js';
import { api, bearer, createProduct, signInCustomer } from './helpers.js';

const INITIATE = '/api/v1/payments/initiate';

let customer;
let variant;
let sentToGateway; // { url, form } of the last gateway call
let gatewayAnswer; // what the fake gateway replies

beforeEach(async () => {
  customer = await signInCustomer();
  const product = await createProduct();
  variant = { product, v: product.variants[0] }; // S / Black, 900, stock 5

  sentToGateway = null;
  gatewayAnswer = { status: 'SUCCESS', sessionkey: 'SESSION123', GatewayPageURL: 'https://sandbox.sslcommerz.com/pay/abc' };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url, init) => {
      sentToGateway = { url, form: Object.fromEntries(new URLSearchParams(init.body)) };
      return { status: 200, json: async () => gatewayAnswer };
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

const address = { fullName: 'Rahim Uddin', phone: '01712345678', district: 'Dhaka', area: 'Mirpur', addressLine: 'House 12, Road 3' };

const placeOrder = async (paymentMethod = 'online', token = customer.accessToken) => {
  await api()
    .post('/api/v1/cart/items')
    .set(bearer(token))
    .send({ productId: variant.product._id.toString(), variantId: variant.v._id.toString(), quantity: 1 })
    .expect(200);
  return (await api().post('/api/v1/orders').set(bearer(token)).send({ deliveryAddress: address, paymentMethod }).expect(201)).body.data;
};

const initiate = (orderId, token = customer.accessToken) => api().post(INITIATE).set(bearer(token)).send({ orderId });

describe('POST /payments/initiate', () => {
  it('opens a payment page for the order and records the attempt', async () => {
    const order = await placeOrder();
    const { body } = await initiate(order._id).expect(200);

    expect(body.data.paymentUrl).toBe('https://sandbox.sslcommerz.com/pay/abc');

    const payment = await Payment.findById(body.data.paymentId);
    expect(payment).toMatchObject({ amount: 970, currency: 'BDT', provider: 'sslcommerz', status: 'pending' });
    expect(payment.order.toString()).toBe(order._id);
    expect(payment.user.toString()).toBe(customer.user._id);
    expect(payment.transactionId).toMatch(/^PS-10001-[0-9a-f]{12}$/);
  });

  it('sends the gateway the amount from the order, our id, and the callback addresses', async () => {
    const order = await placeOrder();
    await initiate(order._id).expect(200);
    const payment = await Payment.findOne({ order: order._id });

    expect(sentToGateway.url).toBe('https://sandbox.sslcommerz.com/gwprocess/v4/api.php');
    expect(sentToGateway.form).toMatchObject({
      store_id: 'teststore00',
      store_passwd: 'teststore00@ssl',
      total_amount: '970', // 900 + 70 shipping, from the database
      currency: 'BDT',
      tran_id: payment.transactionId,
      success_url: 'http://api.test/api/v1/payments/success',
      fail_url: 'http://api.test/api/v1/payments/fail',
      cancel_url: 'http://api.test/api/v1/payments/cancel',
      ipn_url: 'http://api.test/api/v1/payments/ipn',
      cus_phone: '01712345678',
      cus_city: 'Dhaka',
    });
  });

  it('ignores any amount the client sends', async () => {
    const order = await placeOrder();
    await api().post(INITIATE).set(bearer(customer.accessToken)).send({ orderId: order._id, amount: 1, totalPrice: 1 }).expect(200);
    expect(sentToGateway.form.total_amount).toBe('970');
  });

  it('gives each retry its own transaction id', async () => {
    const order = await placeOrder();
    await initiate(order._id).expect(200);
    await initiate(order._id).expect(200);
    const payments = await Payment.find({ order: order._id });
    expect(payments).toHaveLength(2);
    expect(new Set(payments.map((p) => p.transactionId)).size).toBe(2);
  });

  it('needs a signed-in customer and a valid order id', async () => {
    await api().post(INITIATE).send({ orderId: '665f1c2e8b1e4a0012345678' }).expect(401);
    await api().post(INITIATE).set(bearer(customer.accessToken)).send({ orderId: 'nope' }).expect(400);
  });

  it("treats someone else's order like a missing one", async () => {
    const order = await placeOrder();
    const other = await signInCustomer();
    await initiate(order._id, other.accessToken).expect(404);
    expect(await Payment.countDocuments()).toBe(0);
  });

  it('refuses a Cash on Delivery order', async () => {
    const order = await placeOrder('cod');
    await initiate(order._id).expect(400);
    expect(sentToGateway).toBeNull();
  });

  it('refuses an order that is already paid', async () => {
    const order = await placeOrder();
    await Order.updateOne({ _id: order._id }, { paymentStatus: 'paid' });
    await initiate(order._id).expect(409);
    expect(sentToGateway).toBeNull();
  });

  it('refuses an order that is no longer pending', async () => {
    const order = await placeOrder();
    await api().patch(`/api/v1/orders/${order._id}/cancel`).set(bearer(customer.accessToken)).send({}).expect(200);
    await initiate(order._id).expect(400);
    expect(sentToGateway).toBeNull();
  });

  it('keeps a failed attempt and hides the gateway reason when the gateway says no', async () => {
    gatewayAnswer = { status: 'FAILED', failedreason: 'Invalid Store ID: teststore00' };
    const order = await placeOrder();
    const res = await initiate(order._id).expect(502);

    expect(JSON.stringify(res.body)).not.toContain('teststore00');
    const payment = await Payment.findOne({ order: order._id });
    expect(payment.status).toBe('failed');
  });

  it('answers 502 when the gateway cannot be reached', async () => {
    vi.stubGlobal('fetch', vi.fn(async () => { throw new Error('network down'); }));
    const order = await placeOrder();
    await initiate(order._id).expect(502);
    expect((await Payment.findOne({ order: order._id })).status).toBe('failed');
  });
});

// ---------- 36b: confirming a payment ----------

const PAYMENTS = '/api/v1/payments';
let validation; // what the fake gateway answers to "is this val_id real?"; null = unreachable

// Place an online order, start paying, and set up the gateway so it will confirm exactly this payment.
const startPayment = async () => {
  const order = await placeOrder();
  await initiate(order._id).expect(200);
  const payment = await Payment.findOne({ order: order._id });
  validation = {
    status: 'VALID', tran_id: payment.transactionId, amount: '970.00', currency_type: 'BDT', currency_amount: '970.00',
    bank_tran_id: 'BANK123', card_type: 'VISA-Dutch Bangla', card_no: '432149XXXXXX0667', card_issuer: 'SOME BANK', risk_level: '0',
  };
  return { order, payment };
};

// Refunds: what the fake gateway answers, and what reached it.
let refundAnswer;
let refundQueryAnswer;
let refundCalls;
let refundNetworkDown;

const fakeGateway = () =>
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url) => {
      if (String(url).includes('merchantTransIDvalidationAPI')) {
        if (refundNetworkDown) throw new Error('network down');
        const params = Object.fromEntries(new URL(String(url)).searchParams);
        if (params.refund_ref_id) return { status: 200, json: async () => refundQueryAnswer };
        refundCalls.push(params);
        await new Promise((resolve) => setTimeout(resolve, 60)); // slow on purpose: simultaneous clicks must overlap
        return { status: 200, json: async () => refundAnswer };
      }
      if (String(url).includes('validationserverAPI')) {
        if (!validation) throw new Error('network down');
        return { status: 200, json: async () => validation };
      }
      return { status: 200, json: async () => gatewayAnswer };
    }),
  );

const callback = (name, body) => api().post(`${PAYMENTS}/${name}`).type('form').send(body);
const orderNow = (order) => Order.findById(order._id);

describe('payment confirmation', () => {
  beforeEach(fakeGateway);

  it('marks the order paid when SSLCommerz confirms the payment, and sends the browser back to the order', async () => {
    const { order, payment } = await startPayment();
    const res = await callback('success', { tran_id: payment.transactionId, val_id: 'V1', status: 'VALID' }).expect(303);

    expect(res.headers.location).toBe(`http://localhost:3000/orders/${order._id}?payment=paid`);
    expect(await orderNow(order)).toMatchObject({ paymentStatus: 'paid', status: 'pending' });
    expect((await orderNow(order)).paidAt).toBeInstanceOf(Date);
    expect((await Payment.findById(payment._id)).status).toBe('succeeded');
  });

  it('lets the admin confirm the order once it is paid', async () => {
    const { order, payment } = await startPayment();
    await callback('success', { tran_id: payment.transactionId, val_id: 'V1' }).expect(303);
    const { createAdmin } = await import('./helpers.js');
    const admin = await createAdmin();
    await api().patch(`/api/v1/orders/${order._id}/status`).set(bearer(admin.accessToken)).send({ status: 'confirmed' }).expect(200);
  });

  it('asks SSLCommerz instead of believing the callback', async () => {
    const { order, payment } = await startPayment();
    validation = { ...validation, status: 'INVALID_TRANSACTION' }; // right amount and id, but not a real payment
    // A forged callback that claims everything is fine:
    const res = await callback('success', { tran_id: payment.transactionId, val_id: 'FAKE', status: 'VALID', amount: '970.00' }).expect(303);
    expect(res.headers.location).toContain('payment=failed');
    expect((await orderNow(order)).paymentStatus).toBe('unpaid');
    expect((await Payment.findById(payment._id)).status).toBe('pending');
  });

  it('refuses a payment for the wrong amount', async () => {
    const { order, payment } = await startPayment();
    validation = { ...validation, amount: '10.00', currency_amount: '10.00' };
    await callback('success', { tran_id: payment.transactionId, val_id: 'V1' }).expect(303);
    expect((await orderNow(order)).paymentStatus).toBe('unpaid');
  });

  it('refuses a payment in the wrong currency', async () => {
    const { order, payment } = await startPayment();
    validation = { ...validation, currency_type: 'USD' };
    await callback('success', { tran_id: payment.transactionId, val_id: 'V1' }).expect(303);
    expect((await orderNow(order)).paymentStatus).toBe('unpaid');
  });

  it("refuses a payment that belongs to a different attempt", async () => {
    const { order, payment } = await startPayment();
    validation = { ...validation, tran_id: 'SOMEONE-ELSES-PAYMENT' };
    await callback('success', { tran_id: payment.transactionId, val_id: 'V1' }).expect(303);
    expect((await orderNow(order)).paymentStatus).toBe('unpaid');
  });

  it('does not pay a different order from a stolen val_id', async () => {
    const first = await startPayment();
    const second = await startPayment();
    validation = { status: 'VALID', tran_id: first.payment.transactionId, amount: '970.00', currency_type: 'BDT' };
    await callback('success', { tran_id: second.payment.transactionId, val_id: 'V-of-first' }).expect(303);
    expect((await orderNow(second.order)).paymentStatus).toBe('unpaid');
  });

  it('ignores an unknown transaction id or a missing val_id', async () => {
    const { order, payment } = await startPayment();
    await callback('success', { tran_id: 'PS-0-unknown', val_id: 'V1' }).expect(303);
    await callback('success', { tran_id: payment.transactionId }).expect(303);
    await callback('success', {}).expect(303);
    expect((await orderNow(order)).paymentStatus).toBe('unpaid');
  });

  it('keeps the attempt pending when the gateway cannot be reached', async () => {
    const { order, payment } = await startPayment();
    validation = null;
    const res = await callback('success', { tran_id: payment.transactionId, val_id: 'V1' }).expect(303);
    expect(res.headers.location).toContain('payment=pending');
    expect((await Payment.findById(payment._id)).status).toBe('pending');
    expect((await orderNow(order)).paymentStatus).toBe('unpaid');
  });

  it('counts a payment once when the browser and the IPN both arrive', async () => {
    const { order, payment } = await startPayment();
    const body = { tran_id: payment.transactionId, val_id: 'V1' };
    await Promise.all([callback('success', body), callback('ipn', body), callback('ipn', body)]);
    await callback('ipn', body).expect(200);
    const paidAt = (await orderNow(order)).paidAt;
    await callback('success', body).expect(303);
    expect((await orderNow(order)).paidAt).toEqual(paidAt); // not touched again
    expect(await Payment.countDocuments({ status: 'succeeded' })).toBe(1);
  });

  it('accepts the IPN on its own (the customer closed the tab before coming back)', async () => {
    const { order, payment } = await startPayment();
    await callback('ipn', { tran_id: payment.transactionId, val_id: 'V1', status: 'VALID' }).expect(200);
    expect((await orderNow(order)).paymentStatus).toBe('paid');
  });

  it('closes the attempt on fail and cancel, leaves the order unpaid and lets the customer try again', async () => {
    const { order, payment } = await startPayment();
    const res = await callback('cancel', { tran_id: payment.transactionId }).expect(303);
    expect(res.headers.location).toBe(`http://localhost:3000/orders/${order._id}?payment=cancelled`);
    expect((await Payment.findById(payment._id)).status).toBe('failed');
    expect((await orderNow(order)).paymentStatus).toBe('unpaid');

    const failed = await callback('fail', { tran_id: payment.transactionId }).expect(303);
    expect(failed.headers.location).toContain('payment=failed');
    await initiate(order._id).expect(200);
  });

  it('still accepts a real payment after a forged /fail call', async () => {
    const { order, payment } = await startPayment();
    await callback('fail', { tran_id: payment.transactionId }).expect(303);
    await callback('ipn', { tran_id: payment.transactionId, val_id: 'V1' }).expect(200);
    expect((await orderNow(order)).paymentStatus).toBe('paid');
    expect((await Payment.findById(payment._id)).status).toBe('succeeded');
  });

  it('never lets a fail or cancel call undo a payment', async () => {
    const { order, payment } = await startPayment();
    await callback('ipn', { tran_id: payment.transactionId, val_id: 'V1' }).expect(200);
    await callback('fail', { tran_id: payment.transactionId }).expect(303);
    await callback('cancel', { tran_id: payment.transactionId }).expect(303);
    expect((await Payment.findById(payment._id)).status).toBe('succeeded');
    expect((await orderNow(order)).paymentStatus).toBe('paid');
  });

  it('still records a real payment for an order that was cancelled meanwhile, without taking stock again', async () => {
    const { order, payment } = await startPayment();
    await api().patch(`/api/v1/orders/${order._id}/cancel`).set(bearer(customer.accessToken)).send({}).expect(200);
    const { Product } = await import('../src/modules/product/product.model.js');
    const stockBefore = (await Product.findById(variant.product._id)).variants.id(variant.v._id).stock;

    await callback('ipn', { tran_id: payment.transactionId, val_id: 'V1' }).expect(200);
    expect(await orderNow(order)).toMatchObject({ status: 'cancelled', paymentStatus: 'paid' });
    expect((await Product.findById(variant.product._id)).variants.id(variant.v._id).stock).toBe(stockBefore);
  });
});

// ---------- 36c: unpaid online orders expire ----------

describe('expiring unpaid online orders', () => {
  beforeEach(fakeGateway);

  const later = (minutes) => new Date(Date.now() + minutes * 60 * 1000);
  const stockOf = async () => (await (await import('../src/modules/product/product.model.js')).Product.findById(variant.product._id)).variants.id(variant.v._id).stock;
  const sweep = async (minutes) => (await import('../src/modules/order/order.service.js')).OrderServices.expireUnpaidOnlineOrders(later(minutes));

  it('cancels an online order that stayed unpaid for 30 minutes, gives the stock back and closes its attempts', async () => {
    const { order, payment } = await startPayment();
    expect(await stockOf()).toBe(4);

    expect(await sweep(31)).toBe(1);

    const cancelled = await orderNow(order);
    expect(cancelled).toMatchObject({ status: 'cancelled', paymentStatus: 'unpaid' });
    expect(cancelled.cancelledAt).toBeInstanceOf(Date);
    expect(cancelled.statusHistory.at(-1)).toMatchObject({ status: 'cancelled', note: 'Not paid in time', changedBy: null });
    expect(await stockOf()).toBe(5);
    expect((await Payment.findById(payment._id)).status).toBe('failed');
  });

  it('leaves a recent order alone', async () => {
    const { order } = await startPayment();
    expect(await sweep(29)).toBe(0);
    expect((await orderNow(order)).status).toBe('pending');
    expect(await stockOf()).toBe(4);
  });

  it('never cancels a paid order, Cash on Delivery orders or orders the shop already confirmed', async () => {
    const paid = await startPayment();
    await callback('ipn', { tran_id: paid.payment.transactionId, val_id: 'V1' }).expect(200);
    const cod = await placeOrder('cod');
    const confirmed = await placeOrder();
    await Order.updateOne({ _id: confirmed._id }, { status: 'confirmed' });

    expect(await sweep(24 * 60)).toBe(0);
    expect((await orderNow(paid.order)).status).toBe('pending');
    expect((await orderNow(cod)).status).toBe('pending');
    expect((await orderNow(confirmed)).status).toBe('confirmed');
  });

  it('does not cancel an order that gets paid while the sweep is running', async () => {
    const { order, payment } = await startPayment();
    const { Order: OrderModel } = await import('../src/modules/order/order.model.js');
    // The sweep has already read the order as unpaid when the payment lands:
    const realFind = OrderModel.find.bind(OrderModel);
    vi.spyOn(OrderModel, 'find').mockImplementationOnce((...args) => {
      const query = realFind(...args);
      const then = query.then.bind(query);
      query.then = (resolve, reject) =>
        then(async (orders) => {
          await callback('ipn', { tran_id: payment.transactionId, val_id: 'V1' });
          return orders;
        }).then(resolve, reject);
      return query;
    });

    expect(await sweep(31)).toBe(0);
    expect(await orderNow(order)).toMatchObject({ status: 'pending', paymentStatus: 'paid' });
    expect(await stockOf()).toBe(4);
  });

  it('is safe to run twice: stock comes back once', async () => {
    await startPayment();
    await Promise.all([sweep(31), sweep(31)]);
    expect(await stockOf()).toBe(5);
  });

  it('refuses a new payment attempt once the time limit has passed', async () => {
    const order = await placeOrder();
    vi.useFakeTimers({ toFake: ['Date'], now: later(31) });
    try {
      await initiate(order._id).expect(400);
    } finally {
      vi.useRealTimers();
    }
    expect(await Payment.countDocuments()).toBe(0);
  });

  it('still records a late payment for the cancelled order (so the admin can refund it)', async () => {
    const { order, payment } = await startPayment();
    await sweep(31);
    await callback('ipn', { tran_id: payment.transactionId, val_id: 'V1' }).expect(200);
    expect(await orderNow(order)).toMatchObject({ status: 'cancelled', paymentStatus: 'paid' });
    expect(await stockOf()).toBe(5); // not taken a second time
  });
});

describe('the expiry timer', () => {
  it('sweeps at start-up and then on every tick, and survives a failing sweep', async () => {
    vi.useFakeTimers();
    try {
      const { OrderServices } = await import('../src/modules/order/order.service.js');
      const { startOrderExpiryJob } = await import('../src/modules/order/order.jobs.js');
      const { EXPIRY_SWEEP_INTERVAL_MS } = await import('../src/modules/order/order.constant.js');
      const spy = vi.spyOn(OrderServices, 'expireUnpaidOnlineOrders').mockRejectedValueOnce(new Error('db down')).mockResolvedValue(0);
      vi.spyOn(console, 'error').mockImplementation(() => {});

      const timer = startOrderExpiryJob();
      expect(spy).toHaveBeenCalledTimes(1); // right away
      await vi.advanceTimersByTimeAsync(EXPIRY_SWEEP_INTERVAL_MS * 2);
      expect(spy).toHaveBeenCalledTimes(3); // and every interval, even after the first one failed
      clearInterval(timer);
    } finally {
      vi.useRealTimers();
      vi.restoreAllMocks();
    }
  });
});


// ---------- 36e: refunds ----------

describe('refunds', () => {
  let admin;
  const refund = (orderId, body = {}, token = admin.accessToken) =>
    api().post(`${PAYMENTS}/orders/${orderId}/refund`).set(bearer(token)).send(body);
  const check = (orderId) => api().post(`${PAYMENTS}/orders/${orderId}/refund/check`).set(bearer(admin.accessToken));

  beforeEach(async () => {
    fakeGateway();
    const { createAdmin } = await import('./helpers.js');
    admin = await createAdmin();
    refundCalls = [];
    refundNetworkDown = false;
    refundAnswer = { APIConnect: 'DONE', bank_tran_id: 'BANK123', trans_id: 'x', refund_ref_id: 'REF1', status: 'success', errorReason: '' };
    refundQueryAnswer = { APIConnect: 'DONE', status: 'processing', refund_ref_id: 'REF1' };
  });

  // A paid online order that the customer then cancelled.
  const paidAndCancelled = async () => {
    const { order, payment } = await startPayment();
    await callback('ipn', { tran_id: payment.transactionId, val_id: 'V1' }).expect(200);
    await api().patch(`/api/v1/orders/${order._id}/cancel`).set(bearer(customer.accessToken)).send({}).expect(200);
    return { order, payment };
  };

  it('keeps only what we need from the gateway answer (no card details) and the id a refund needs', async () => {
    const { payment } = await paidAndCancelled();
    const saved = await Payment.findById(payment._id);
    expect(saved).toMatchObject({ bankTransactionId: 'BANK123', riskLevel: '0' });
    expect(saved.gatewayResponse).toMatchObject({ bank_tran_id: 'BANK123', card_type: 'VISA-Dutch Bangla' });
    expect(JSON.stringify(saved.gatewayResponse)).not.toMatch(/card_no|432149|SOME BANK/);
  });

  it('refunds the whole amount of a paid order that was cancelled', async () => {
    const { order, payment } = await paidAndCancelled();
    const { body } = await refund(order._id, { reason: 'Customer cancelled' }).expect(200);

    expect(body.data.refund).toMatchObject({ status: 'processing', amount: 970, reason: 'Customer cancelled' });
    expect(refundCalls).toHaveLength(1);
    expect(refundCalls[0]).toMatchObject({ bank_tran_id: 'BANK123', refund_amount: '970', refund_remarks: 'Customer cancelled', store_id: 'teststore00' });
    expect(await Payment.findById(payment._id)).toMatchObject({ status: 'refunded', refund: expect.objectContaining({ refundRefId: 'REF1', status: 'processing' }) });
    expect(await orderNow(order)).toMatchObject({ status: 'cancelled', paymentStatus: 'refunded' });
  });

  it('also refunds a returned order, and a late payment for an expired order', async () => {
    const late = await startPayment();
    const { OrderServices } = await import('../src/modules/order/order.service.js');
    await OrderServices.expireUnpaidOnlineOrders(new Date(Date.now() + 31 * 60 * 1000));
    await callback('ipn', { tran_id: late.payment.transactionId, val_id: 'V1' }).expect(200);
    expect(await orderNow(late.order)).toMatchObject({ status: 'cancelled', paymentStatus: 'paid' });
    await refund(late.order._id).expect(200);

    const returned = await startPayment();
    await callback('ipn', { tran_id: returned.payment.transactionId, val_id: 'V1' }).expect(200);
    await Order.updateOne({ _id: returned.order._id }, { status: 'returned' });
    await refund(returned.order._id).expect(200);
  });

  it('is for admins only', async () => {
    const { order } = await paidAndCancelled();
    await refund(order._id, {}, customer.accessToken).expect(403);
    await api().post(`${PAYMENTS}/orders/${order._id}/refund`).send({}).expect(401);
    await api().get(`${PAYMENTS}/orders/${order._id}`).set(bearer(customer.accessToken)).expect(403);
    expect(refundCalls).toHaveLength(0);
  });

  it('refuses orders that are not paid online, or not cancelled / returned yet', async () => {
    const unpaid = await placeOrder();
    await refund(unpaid._id).expect(400);

    const cod = await placeOrder('cod');
    await refund(cod._id).expect(400);

    const stillOpen = await startPayment();
    await callback('ipn', { tran_id: stillOpen.payment.transactionId, val_id: 'V1' }).expect(200);
    const res = await refund(stillOpen.order._id).expect(400);
    expect(res.body.message).toBe('Cancel or return the order first, then refund it');

    await api().post(`${PAYMENTS}/orders/665f1c2e8b1e4a0012345678/refund`).set(bearer(admin.accessToken)).send({}).expect(404);
    expect(refundCalls).toHaveLength(0);
  });

  it('does not refund twice', async () => {
    const { order } = await paidAndCancelled();
    await refund(order._id).expect(200);
    const again = await refund(order._id).expect(400);
    expect(again.body.message).toBe('This order has already been refunded');
    expect(refundCalls).toHaveLength(1);
  });

  it('lets only one of two simultaneous clicks reach the gateway', async () => {
    const { order } = await paidAndCancelled();
    const results = await Promise.all([refund(order._id), refund(order._id), refund(order._id)]);
    expect(results.filter((r) => r.status === 200)).toHaveLength(1);
    expect(refundCalls).toHaveLength(1);
  });

  it('keeps the order "paid" and shows the gateway reason when the gateway says no, and allows another try', async () => {
    const { order, payment } = await paidAndCancelled();
    refundAnswer = { APIConnect: 'DONE', status: 'failed', errorReason: 'Insufficient balance' };
    const res = await refund(order._id).expect(502);
    expect(res.body.message).toContain('Insufficient balance');
    expect(await orderNow(order)).toMatchObject({ paymentStatus: 'paid' });
    expect(await Payment.findById(payment._id)).toMatchObject({ status: 'succeeded', refund: expect.objectContaining({ status: 'failed', error: 'Insufficient balance' }) });

    refundAnswer = { APIConnect: 'DONE', refund_ref_id: 'REF2', status: 'success', errorReason: '' };
    await refund(order._id).expect(200);
    expect(await orderNow(order)).toMatchObject({ paymentStatus: 'refunded' });
  });

  it('can be retried after a network failure, and accepts "already initiated" for the same refund', async () => {
    const { order } = await paidAndCancelled();
    refundNetworkDown = true;
    await refund(order._id).expect(502);
    expect(await orderNow(order)).toMatchObject({ paymentStatus: 'paid' });

    refundNetworkDown = false;
    refundAnswer = { APIConnect: 'DONE', refund_ref_id: 'REF1', status: 'processing', errorReason: 'Already refund initiated!' };
    await refund(order._id).expect(200);
    expect(await orderNow(order)).toMatchObject({ paymentStatus: 'refunded' });
  });

  it('cannot refund a payment that has no gateway transaction id', async () => {
    const { order, payment } = await paidAndCancelled();
    await Payment.updateOne({ _id: payment._id }, { bankTransactionId: null });
    await refund(order._id).expect(409);
    expect(refundCalls).toHaveLength(0);
  });

  it('checks how the refund is going: still processing, then refunded', async () => {
    const { order, payment } = await paidAndCancelled();
    await refund(order._id).expect(200);

    expect((await check(order._id).expect(200)).body.data.refund.status).toBe('processing');
    refundQueryAnswer = { status: 'refunded', refund_ref_id: 'REF1', refunded_on: '2026-12-05 10:00:00' };
    const { body } = await check(order._id).expect(200);
    expect(body.data.refund.status).toBe('refunded');
    expect(body.data.refund.completedAt).toBeTruthy();
    expect(await orderNow(order)).toMatchObject({ paymentStatus: 'refunded' });
    expect((await Payment.findById(payment._id)).status).toBe('refunded');
  });

  it('puts the order back to "paid" when the gateway cancels the refund, so it can be tried again', async () => {
    const { order, payment } = await paidAndCancelled();
    await refund(order._id).expect(200);
    refundQueryAnswer = { status: 'cancelled', refund_ref_id: 'REF1' };
    const { body } = await check(order._id).expect(200);
    expect(body.data.refund).toMatchObject({ status: 'failed', error: 'The payment service cancelled the refund' });
    expect(await orderNow(order)).toMatchObject({ paymentStatus: 'paid' });
    expect((await Payment.findById(payment._id)).status).toBe('succeeded');
    await refund(order._id).expect(200);
  });

  it('has nothing to check before a refund was started', async () => {
    const { order } = await paidAndCancelled();
    await check(order._id).expect(404);
  });

  it("shows an order's payments to the admin without the raw gateway answer", async () => {
    const { order } = await paidAndCancelled();
    await refund(order._id).expect(200);
    const { body } = await api().get(`${PAYMENTS}/orders/${order._id}`).set(bearer(admin.accessToken)).expect(200);

    expect(body.data).toHaveLength(1);
    expect(body.data[0]).toMatchObject({ amount: 970, status: 'refunded', paymentMethod: 'VISA-Dutch Bangla', riskLevel: '0', refund: { status: 'processing', amount: 970 } });
    expect(body.data[0]).not.toHaveProperty('gatewayResponse');
    expect(body.data[0]).not.toHaveProperty('bankTransactionId');
    await api().get(`${PAYMENTS}/orders/665f1c2e8b1e4a0012345678`).set(bearer(admin.accessToken)).expect(404);
  });
});
