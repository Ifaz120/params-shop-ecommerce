// SERVICE = business logic + database work. Knows nothing about req/res.
import crypto from 'node:crypto';
import { status as httpStatus } from 'http-status';
import config from '../../config/index.js';
import AppError from '../../errors/AppError.js';
import { Order } from '../order/order.model.js';
import { ONLINE_PAYMENT_TIMEOUT_MINUTES, ORDER_STATUS, PAYMENT_METHOD } from '../order/order.constant.js';
import { Payment } from './payment.model.js';
import { PAYMENT_OUTCOME, PAYMENT_PROVIDER, PAYMENT_RECORD_STATUS, REFUND_STATUS } from './payment.constant.js';
import { createSession, isGatewayConfigured, queryRefund, requestRefund, validatePayment } from './sslcommerz.gateway.js';

// Our own unique id for ONE payment attempt (the gateway echoes it back). The random part means a retry
// after a failed attempt gets a fresh id, and nobody can guess another customer's id.
const newTransactionId = (orderNumber) => `${orderNumber}-${crypto.randomBytes(6).toString('hex')}`;

const callbackUrls = () => {
  const base = `${config.serverUrl}/api/v1/payments`;
  return { success: `${base}/success`, fail: `${base}/fail`, cancel: `${base}/cancel`, ipn: `${base}/ipn` };
};

// Starts paying for an order. The amount comes from the ORDER in our database, never from the request.
// Returns the gateway's payment page address; the browser is sent there.
const initiatePayment = async (user, orderId) => {
  // Someone else's order looks the same as a missing one (404), like everywhere else.
  const order = await Order.findOne({ _id: orderId, user: user._id });
  if (!order) throw new AppError(httpStatus.NOT_FOUND, 'Order not found');

  if (order.paymentMethod !== PAYMENT_METHOD.online) {
    throw new AppError(httpStatus.BAD_REQUEST, 'This order is Cash on Delivery, there is nothing to pay online');
  }
  if (order.paymentStatus === 'paid') throw new AppError(httpStatus.CONFLICT, 'This order is already paid');
  if (order.status !== ORDER_STATUS.pending) {
    throw new AppError(httpStatus.BAD_REQUEST, `A ${order.status} order can no longer be paid`);
  }
  // Past the time limit the order is about to be cancelled (the sweep runs every few minutes): don't take money for it.
  if (order.createdAt.getTime() < Date.now() - ONLINE_PAYMENT_TIMEOUT_MINUTES * 60 * 1000) {
    throw new AppError(httpStatus.BAD_REQUEST, 'The time to pay for this order has run out. Please place a new order');
  }
  if (!isGatewayConfigured()) {
    throw new AppError(httpStatus.SERVICE_UNAVAILABLE, 'Online payment is not set up on the server yet');
  }

  const payment = await Payment.create({
    order: order._id,
    user: user._id,
    amount: order.totalPrice,
    currency: order.currency,
    provider: PAYMENT_PROVIDER.sslcommerz,
    transactionId: newTransactionId(order.orderNumber),
  });

  const address = order.deliveryAddress;
  let session;
  try {
    session = await createSession({
      transactionId: payment.transactionId,
      amount: order.totalPrice,
      currency: order.currency,
      productName: `Order ${order.orderNumber}`,
      customer: {
        name: address.fullName,
        email: user.email,
        phone: address.phone,
        address: address.addressLine,
        city: address.district,
      },
      urls: callbackUrls(),
    });
  } catch (error) {
    // The real reason goes to the log only (it can name account details). The attempt is kept as failed.
    console.error('Payment session failed:', error?.message ?? error);
    payment.status = PAYMENT_RECORD_STATUS.failed;
    payment.gatewayResponse = { error: String(error?.message ?? error) };
    await payment.save();
    throw new AppError(httpStatus.BAD_GATEWAY, 'The payment page could not be opened. Please try again');
  }

  payment.gatewayResponse = { sessionKey: session.sessionKey };
  await payment.save();
  return { paymentId: payment._id, paymentUrl: session.gatewayUrl };
};

// ---------- Confirming a payment (36b) ----------

const pick = (object, keys) => Object.fromEntries(keys.filter((key) => key in object).map((key) => [key, object[key]]));

const VALID_GATEWAY_STATUSES = ['VALID', 'VALIDATED'];

// Marks the order paid. Safe to run twice (only an unpaid order changes), so a retried callback is harmless.
// An order that was cancelled meanwhile still becomes "paid": the money really arrived, so the admin can see
// it and refund it (36e). Stock is NOT taken again.
const markOrderPaid = (orderId) =>
  Order.updateOne({ _id: orderId, paymentStatus: { $ne: 'paid' } }, { $set: { paymentStatus: 'paid', paidAt: new Date() } });

// Success callback (customer's browser) and IPN (SSLCommerz's server) both end up here.
// The callback only tells us WHICH attempt and a val_id. Whether it was really paid, and for how much, is
// decided by asking SSLCommerz ourselves. Returns { outcome, orderId } for the browser redirect.
const confirmPayment = async ({ tran_id: transactionId, val_id: valId } = {}) => {
  const payment = typeof transactionId === 'string' && (await Payment.findOne({ transactionId }));
  if (!payment) return { outcome: PAYMENT_OUTCOME.failed, orderId: null };

  const done = { orderId: payment.order };
  if (payment.status === PAYMENT_RECORD_STATUS.succeeded) {
    await markOrderPaid(payment.order); // heals a crash between the two writes
    return { ...done, outcome: PAYMENT_OUTCOME.paid };
  }
  if (payment.status === PAYMENT_RECORD_STATUS.refunded || typeof valId !== 'string' || !valId) {
    return { ...done, outcome: PAYMENT_OUTCOME.failed };
  }

  let result;
  try {
    result = await validatePayment(valId);
  } catch (error) {
    // Gateway unreachable: leave the attempt as it is. The IPN (or a retry) will settle it.
    console.error('Payment validation failed:', error?.message ?? error);
    return { ...done, outcome: PAYMENT_OUTCOME.pending };
  }

  // Everything must agree with OUR records: same attempt, same money. Otherwise it is not this payment.
  const paidAmount = Number(result?.currency_amount ?? result?.amount);
  const matches =
    VALID_GATEWAY_STATUSES.includes(result?.status) &&
    result.tran_id === payment.transactionId &&
    (result.currency_type ?? payment.currency) === payment.currency &&
    paidAmount === payment.amount;
  if (!matches) {
    console.error(`Payment ${payment.transactionId} did not pass validation:`, result?.status, result?.amount, result?.currency_type);
    return { ...done, outcome: PAYMENT_OUTCOME.failed };
  }

  // Only one of the simultaneous callers wins this update, the other one finds nothing to change.
  // (A "failed" attempt may still succeed: a forged /fail call must not be able to block a real payment.)
  await Payment.updateOne(
    { _id: payment._id, status: { $in: [PAYMENT_RECORD_STATUS.pending, PAYMENT_RECORD_STATUS.failed] } },
    {
      $set: {
        status: PAYMENT_RECORD_STATUS.succeeded,
        bankTransactionId: result.bank_tran_id ?? null,
        riskLevel: result.risk_level ?? null,
        // Only what we may need later. The gateway's answer also has a masked card number and the bank: not ours to keep.
        gatewayResponse: pick(result, ['status', 'tran_id', 'val_id', 'bank_tran_id', 'amount', 'currency_type', 'card_type', 'risk_level', 'validated_on']),
      },
    },
  );
  await markOrderPaid(payment.order);
  return { ...done, outcome: PAYMENT_OUTCOME.paid };
};

// Fail / cancel callbacks. They only close THIS attempt (the order stays unpaid, the customer may try again).
// They never mark anything paid, and a real payment can still succeed afterwards, so a forged call is harmless.
const closeAttempt = async ({ tran_id: transactionId } = {}, outcome) => {
  const payment = typeof transactionId === 'string' && (await Payment.findOne({ transactionId }));
  if (!payment) return { outcome, orderId: null };
  await Payment.updateOne(
    { _id: payment._id, status: PAYMENT_RECORD_STATUS.pending },
    { $set: { status: PAYMENT_RECORD_STATUS.failed, gatewayResponse: { closedBy: outcome } } },
  );
  return { outcome, orderId: payment.order };
};

// Where the customer's browser goes after the gateway: the order page, with the result in the address.
const clientReturnUrl = ({ outcome, orderId }) => {
  const path = orderId ? `/orders/${orderId}` : '/orders';
  return `${config.clientUrl.replace(/\/+$/, '')}${path}?payment=${outcome}`;
};

// ---------- Admin: payments and refunds (36e) ----------

// What the admin sees about the payments of an order. Never the raw gateway answer.
const toAdminView = (payment) => ({
  _id: payment._id,
  amount: payment.amount,
  currency: payment.currency,
  provider: payment.provider,
  transactionId: payment.transactionId,
  status: payment.status,
  riskLevel: payment.riskLevel,
  paymentMethod: payment.gatewayResponse?.card_type ?? null,
  refund: payment.refund?.status
    ? {
        status: payment.refund.status,
        amount: payment.refund.amount,
        reason: payment.refund.reason,
        requestedAt: payment.refund.requestedAt,
        completedAt: payment.refund.completedAt,
        error: payment.refund.error,
      }
    : null,
  createdAt: payment.createdAt,
  updatedAt: payment.updatedAt,
});

const getOrderPayments = async (orderId) => {
  if (!(await Order.exists({ _id: orderId }))) throw new AppError(httpStatus.NOT_FOUND, 'Order not found');
  const payments = await Payment.find({ order: orderId }).sort({ createdAt: -1 });
  return payments.map(toAdminView);
};

// Gives the customer's money back for an order that was cancelled or returned after being paid online.
// The whole amount (items + delivery). It is the admin's decision, so nothing refunds by itself.
const refundOrder = async (adminId, orderId, reason) => {
  const order = await Order.findById(orderId);
  if (!order) throw new AppError(httpStatus.NOT_FOUND, 'Order not found');
  if (order.paymentMethod !== PAYMENT_METHOD.online || order.paymentStatus !== 'paid') {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      order.paymentStatus === 'refunded' ? 'This order has already been refunded' : 'Only a paid online order can be refunded',
    );
  }
  if (![ORDER_STATUS.cancelled, ORDER_STATUS.returned].includes(order.status)) {
    throw new AppError(httpStatus.BAD_REQUEST, 'Cancel or return the order first, then refund it');
  }
  if (!isGatewayConfigured()) {
    throw new AppError(httpStatus.SERVICE_UNAVAILABLE, 'Online payment is not set up on the server yet');
  }

  // Take the payment for refunding in ONE update: two clicks (or two admins) at once get one winner, the other a 409.
  const payment = await Payment.findOneAndUpdate(
    {
      order: order._id,
      status: PAYMENT_RECORD_STATUS.succeeded,
      'refund.status': { $in: [null, REFUND_STATUS.failed] },
    },
    {
      $set: {
        'refund.status': REFUND_STATUS.requesting,
        'refund.amount': order.totalPrice,
        'refund.reason': reason ?? null,
        'refund.requestedBy': adminId,
        'refund.requestedAt': new Date(),
        'refund.error': null,
      },
    },
    { returnDocument: 'after' },
  );
  if (!payment) throw new AppError(httpStatus.CONFLICT, 'A refund for this order is already being processed');
  if (!payment.bankTransactionId) {
    await Payment.updateOne({ _id: payment._id }, { $set: { 'refund.status': REFUND_STATUS.failed, 'refund.error': 'No gateway transaction id was saved for this payment' } });
    throw new AppError(httpStatus.CONFLICT, 'This payment has no gateway transaction id, so it cannot be refunded here. Refund it from the SSLCommerz dashboard');
  }

  let answer;
  try {
    answer = await requestRefund({
      bankTransactionId: payment.bankTransactionId,
      amount: order.totalPrice,
      remarks: reason || `Refund for order ${order.orderNumber}`,
      reference: `${order.orderNumber}-refund`,
    });
  } catch (error) {
    // We can't tell whether the gateway got it. Asking again is safe (it answers "already initiated" with the same reference).
    console.error('Refund request failed:', error?.message ?? error);
    await Payment.updateOne({ _id: payment._id }, { $set: { 'refund.status': REFUND_STATUS.failed, 'refund.error': 'The payment service could not be reached' } });
    throw new AppError(httpStatus.BAD_GATEWAY, 'The refund could not be sent to the payment service. Try again in a moment');
  }

  if (!answer.accepted) {
    await Payment.updateOne({ _id: payment._id }, { $set: { 'refund.status': REFUND_STATUS.failed, 'refund.error': answer.reason } });
    throw new AppError(httpStatus.BAD_GATEWAY, `The payment service did not accept the refund: ${answer.reason}`);
  }

  // Accepted: the money is on its way back. The order says "refunded" from now on; "processing" lasts until the bank settles.
  await Payment.updateOne(
    { _id: payment._id },
    { $set: { status: PAYMENT_RECORD_STATUS.refunded, 'refund.status': REFUND_STATUS.processing, 'refund.refundRefId': answer.refundRefId } },
  );
  await Order.updateOne({ _id: order._id, paymentStatus: 'paid' }, { $set: { paymentStatus: 'refunded' } });
  return toAdminView(await Payment.findById(payment._id));
};

// Asks SSLCommerz how a refund is going and records the answer. 'cancelled' (the bank did not return it) puts the order back to
// "paid" so the admin can try again.
const checkRefund = async (orderId) => {
  const payment = await Payment.findOne({ order: orderId, 'refund.status': { $in: [REFUND_STATUS.processing, REFUND_STATUS.refunded] } });
  if (!payment) throw new AppError(httpStatus.NOT_FOUND, 'This order has no refund to check');

  if (payment.refund.status === REFUND_STATUS.processing) {
    let answer;
    try {
      answer = await queryRefund(payment.refund.refundRefId);
    } catch (error) {
      console.error('Refund status check failed:', error?.message ?? error);
      throw new AppError(httpStatus.BAD_GATEWAY, 'Could not ask the payment service. Try again in a moment');
    }
    if (answer.status === 'refunded') {
      await Payment.updateOne({ _id: payment._id, 'refund.status': REFUND_STATUS.processing }, { $set: { 'refund.status': REFUND_STATUS.refunded, 'refund.completedAt': new Date() } });
    } else if (answer.status === 'cancelled') {
      await Payment.updateOne(
        { _id: payment._id, 'refund.status': REFUND_STATUS.processing },
        { $set: { status: PAYMENT_RECORD_STATUS.succeeded, 'refund.status': REFUND_STATUS.failed, 'refund.error': 'The payment service cancelled the refund' } },
      );
      await Order.updateOne({ _id: orderId, paymentStatus: 'refunded' }, { $set: { paymentStatus: 'paid' } });
    }
  }
  return toAdminView(await Payment.findById(payment._id));
};

export const PaymentServices = { initiatePayment, confirmPayment, closeAttempt, clientReturnUrl, getOrderPayments, refundOrder, checkRefund };
