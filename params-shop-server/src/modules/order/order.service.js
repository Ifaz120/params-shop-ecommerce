// SERVICE = business logic + database work. Knows nothing about req/res.
import { status as httpStatus } from 'http-status';
import AppError from '../../errors/AppError.js';
import escapeRegex from '../../utils/escapeRegex.js';
import { nextSequence } from '../../utils/sequence.js';
import { INSIDE_DHAKA_DISTRICT, SHIPPING_ZONE } from '../../constants/bangladesh.js';
import { USER_ROLE } from '../user/user.constant.js';
import { Product } from '../product/product.model.js';
import { Payment } from '../payment/payment.model.js';
import { CartServices } from '../cart/cart.service.js';
import { SettingsServices } from '../settings/settings.service.js';
import { Order } from './order.model.js';
import {
  CUSTOMER_CANCELLABLE_STATUSES,
  ORDER_NUMBER_COUNTER,
  ORDER_NUMBER_START,
  ORDER_STATUS,
  ONLINE_PAYMENT_TIMEOUT_MINUTES,
  ORDER_STATUS_TRANSITIONS,
  PAYMENT_METHOD,
  SHIPMENT_EDITABLE_STATUSES,
  STATUS_TIMESTAMP_FIELD,
  STOCK_RELEASING_STATUSES,
} from './order.constant.js';

// ---------- Shipping ----------

// The zone comes from the district; the fees from Store Settings (the admin can change them).
const calculateShipping = (shippingSettings, district, itemsPrice) => {
  const zone = district === INSIDE_DHAKA_DISTRICT ? SHIPPING_ZONE.insideDhaka : SHIPPING_ZONE.outsideDhaka;
  const { insideDhakaFee, outsideDhakaFee, freeShippingThreshold } = shippingSettings;

  const isFree = freeShippingThreshold !== null && itemsPrice >= freeShippingThreshold;
  const fee = zone === SHIPPING_ZONE.insideDhaka ? insideDhakaFee : outsideDhakaFee;
  return { zone, fee: isFree ? 0 : fee };
};

// ---------- Stock helpers ----------

// Takes stock for every item, ALL OR NOTHING.
// Each line is ONE atomic update on the product document: "take N from THIS variant, but only if
// the product and variant are still active and the variant still has at least N".
//   $elemMatch  finds the variant inside the product's variants array with all three conditions,
//   variants.$  ("the positional operator") then means "that same variant" in the update.
// The same update marks the variant as ordered (hasBeenOrdered), which from now on stops the admin
// from deleting it or changing its option values.
// If two customers buy the last item at the same moment, MongoDB lets only one of them succeed.
// If any line fails, we give back what we already took (a "compensating" step).
const reserveStock = async (items) => {
  const reserved = [];
  for (const item of items) {
    const result = await Product.updateOne(
      {
        _id: item.product,
        isActive: true,
        variants: { $elemMatch: { _id: item.variant, isActive: true, stock: { $gte: item.quantity } } },
      },
      { $inc: { 'variants.$.stock': -item.quantity }, $set: { 'variants.$.hasBeenOrdered': true } },
    );
    if (result.modifiedCount === 0) {
      await releaseStock(reserved);
      throw new AppError(
        httpStatus.CONFLICT,
        `${item.name} (${item.variantTitle}) just sold out or changed. Please review your cart and try again`,
      );
    }
    reserved.push(item);
  }
};

// Gives stock back (failed checkout, cancellation, return).
// Ordered variants can't be deleted, so the variant is always still there.
const releaseStock = async (items) => {
  await Promise.all(
    items.map((item) =>
      Product.updateOne(
        { _id: item.product, 'variants._id': item.variant },
        { $inc: { 'variants.$.stock': item.quantity } },
      ),
    ),
  );
};

// ---------- Views ----------

// Customers see the timeline and notes, but not which staff member made each change.
const toCustomerView = (order) => {
  const data = order.toJSON();
  data.statusHistory = data.statusHistory.map(({ changedBy, ...entry }) => entry);
  return data;
};

const paginate = (query, defaultLimit) => {
  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || defaultLimit;
  return { page, limit, skip: (page - 1) * limit };
};

// ---------- Customer ----------

// Two checkouts of the same cart at the same moment would create two orders: the lock stops that.
const createOrder = async (userId, payload) => {
  if (!(await CartServices.lockForCheckout(userId))) {
    throw new AppError(httpStatus.CONFLICT, 'Your order is already being placed. Please wait a moment.');
  }
  try {
    return await placeOrderFromCart(userId, payload);
  } finally {
    await CartServices.unlockCheckout(userId);
  }
};

const placeOrderFromCart = async (userId, { deliveryAddress, paymentMethod }) => {
  // 1. Read the cart with LIVE prices & stock (same view the cart page shows).
  const cart = await CartServices.getCart(userId);
  if (cart.items.length === 0) throw new AppError(httpStatus.BAD_REQUEST, 'Your cart is empty');
  if (cart.summary.hasIssues) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      'Some items in your cart are unavailable or low on stock. Please update your cart first',
    );
  }

  // 2. Snapshot each line: if prices change tomorrow, this order still shows what was paid.
  const items = cart.items.map(({ product, variant, quantity }) => ({
    product: product._id,
    variant: variant._id,
    name: product.name,
    variantTitle: variant.title,
    sku: variant.sku,
    image: product.image,
    price: variant.finalPrice,
    quantity,
  }));

  // 3. Totals. Shipping fees, currency and the Order Number prefix come from Store Settings.
  const settings = await SettingsServices.getSettings();
  const itemsPrice = cart.summary.subtotal;
  const shipping = calculateShipping(settings.shipping, deliveryAddress.district, itemsPrice);

  // 4. Take the stock (all or nothing).
  await reserveStock(items);

  // 5. Number and save the order. If anything fails from here on, give the stock back.
  let order;
  try {
    const orderNumber = `${settings.orderNumberPrefix}-${ORDER_NUMBER_START + (await nextSequence(ORDER_NUMBER_COUNTER))}`;
    order = await Order.create({
      orderNumber,
      user: userId,
      items,
      deliveryAddress,
      shippingZone: shipping.zone,
      itemsPrice,
      shippingPrice: shipping.fee,
      totalPrice: itemsPrice + shipping.fee,
      currency: settings.currency.code,
      paymentMethod,
      statusHistory: [{ status: ORDER_STATUS.pending, changedBy: userId }],
      // status 'pending' and paymentStatus 'unpaid' come from the model defaults.
    });
  } catch (err) {
    await releaseStock(items);
    throw err;
  }

  // 6. Empty the cart.
  await CartServices.clearCart(userId);
  return toCustomerView(order);
};

const getMyOrders = async (userId, query) => {
  const { page, limit, skip } = paginate(query, 10);
  const filter = { user: userId };

  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    Order.countDocuments(filter),
  ]);
  return { meta: { page, limit, total, totalPages: Math.ceil(total / limit) }, data: orders.map(toCustomerView) };
};

// Customers can only see their own orders; admins can see any.
// For someone else's order we answer 404 (not 403) so we don't reveal that the id exists.
const getOrderById = async (user, orderId) => {
  const isAdmin = user.role === USER_ROLE.admin;
  const filter = { _id: orderId };
  if (!isAdmin) filter.user = user._id;

  const order = await Order.findOne(filter).populate('user', 'name email phone');
  if (!order) throw new AppError(httpStatus.NOT_FOUND, 'Order not found');
  return isAdmin ? order.populate('statusHistory.changedBy', 'name role') : toCustomerView(order);
};

// ---------- Status changes (shared) ----------

// Moves an order from its CURRENT status to `newStatus`, atomically.
// The update only matches if the status is still what we read. So if a customer and an admin
// cancel at the same moment, only one update wins, and stock is given back only once.
// The Status History entry is added in the SAME update, so history and status can never disagree.
// `onlyIf` adds more conditions to that match (the expiry sweep uses it to be sure the order is STILL unpaid).
const transitionStatus = async (order, newStatus, { changedBy, note = null, extraSet = {}, onlyIf = {} }) => {
  const now = new Date();
  const set = { status: newStatus, [STATUS_TIMESTAMP_FIELD[newStatus]]: now, ...extraSet };

  // Cash on Delivery: the courier collected the money on delivery.
  if (newStatus === ORDER_STATUS.delivered && order.paymentMethod === PAYMENT_METHOD.cod) {
    set.paymentStatus = 'paid';
    set.paidAt = now;
  }

  const updated = await Order.findOneAndUpdate(
    { _id: order._id, status: order.status, ...onlyIf },
    { $set: set, $push: { statusHistory: { status: newStatus, note, changedBy, at: now } } },
    { returnDocument: 'after', runValidators: true },
  );
  if (!updated) {
    throw new AppError(httpStatus.CONFLICT, 'Order was changed by someone else, please reload and try again');
  }

  if (STOCK_RELEASING_STATUSES.includes(newStatus)) await releaseStock(order.items);
  // A PAID online order that is cancelled or returned is refunded by the admin on purpose (PaymentServices.refundOrder).
  return updated;
};

const cancelMyOrder = async (userId, orderId, reason) => {
  const order = await Order.findOne({ _id: orderId, user: userId });
  if (!order) throw new AppError(httpStatus.NOT_FOUND, 'Order not found');
  if (!CUSTOMER_CANCELLABLE_STATUSES.includes(order.status)) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      `A ${order.status} order can no longer be cancelled online. Please contact the shop`,
    );
  }
  return toCustomerView(await transitionStatus(order, ORDER_STATUS.cancelled, { changedBy: userId, note: reason }));
};

// ---------- Unpaid online orders ----------

// Cancels online orders nobody paid for within the time limit, and puts their stock back. Run by a timer
// (see order.jobs.js). Safe to run any time and several times: each order is cancelled at most once, and
// only if it is STILL pending and unpaid at that very moment, so a payment landing right now is never cancelled.
// Returns how many orders were cancelled.
const expireUnpaidOnlineOrders = async (now = new Date()) => {
  const cutoff = new Date(now.getTime() - ONLINE_PAYMENT_TIMEOUT_MINUTES * 60 * 1000);
  const stale = await Order.find({
    paymentMethod: PAYMENT_METHOD.online,
    paymentStatus: 'unpaid',
    status: ORDER_STATUS.pending,
    createdAt: { $lt: cutoff },
  });

  let cancelled = 0;
  for (const order of stale) {
    try {
      await transitionStatus(order, ORDER_STATUS.cancelled, {
        changedBy: null,
        note: 'Not paid in time',
        onlyIf: { paymentStatus: 'unpaid' },
      });
    } catch (error) {
      if (!(error instanceof AppError)) throw error;
      continue; // someone paid / cancelled it a moment ago: leave it alone
    }
    cancelled += 1;
    // Its open payment attempts can no longer lead anywhere good: close them.
    await Payment.updateMany(
      { order: order._id, status: 'pending' },
      { $set: { status: 'failed', gatewayResponse: { closedBy: 'expired' } } },
    );
  }
  return cancelled;
};

// ---------- Admin ----------

const getAllOrders = async (query) => {
  const { page, limit, skip } = paginate(query, 20);
  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.paymentStatus) filter.paymentStatus = query.paymentStatus;
  if (query.search) {
    // "PS-10001" -> exact Order Number; "01712" -> customer phone (partial).
    const digits = query.search.replace(/[\s-]/g, '').replace(/^\+?88(?=01)/, '');
    filter.$or = [
      { orderNumber: query.search.toUpperCase() },
      ...(/^\d{3,}$/.test(digits) ? [{ 'deliveryAddress.phone': { $regex: escapeRegex(digits) } }] : []),
    ];
  }

  const [orders, total] = await Promise.all([
    Order.find(filter).populate('user', 'name email').sort({ createdAt: -1 }).skip(skip).limit(limit),
    Order.countDocuments(filter),
  ]);
  return { meta: { page, limit, total, totalPages: Math.ceil(total / limit) }, data: orders };
};

const updateOrderStatus = async (adminId, orderId, { status: newStatus, note, courier, trackingNumber }) => {
  const order = await Order.findById(orderId);
  if (!order) throw new AppError(httpStatus.NOT_FOUND, 'Order not found');

  if (!ORDER_STATUS_TRANSITIONS[order.status].includes(newStatus)) {
    throw new AppError(httpStatus.BAD_REQUEST, `Cannot change order status from ${order.status} to ${newStatus}`);
  }
  // Online orders must be paid before the shop confirms them.
  if (newStatus === ORDER_STATUS.confirmed && order.paymentMethod === PAYMENT_METHOD.online && order.paymentStatus !== 'paid') {
    throw new AppError(httpStatus.BAD_REQUEST, 'This online order has not been paid yet');
  }

  // Courier details may come along when marking the order shipped (or later via /shipment).
  const extraSet = {};
  if (courier || trackingNumber) {
    if (newStatus !== ORDER_STATUS.shipped) {
      throw new AppError(httpStatus.BAD_REQUEST, 'Courier details can only be sent when marking an order shipped');
    }
    if (courier) extraSet['shipment.courier'] = courier;
    if (trackingNumber) extraSet['shipment.trackingNumber'] = trackingNumber;
  }

  return transitionStatus(order, newStatus, { changedBy: adminId, note, extraSet });
};

// Confirms many pending orders. Each goes through the same rules as confirming one, so one that can't be
// confirmed (cancelled meanwhile, unpaid online order...) is reported and doesn't stop the others.
const bulkConfirm = async (adminId, ids) => {
  const found = await Order.find({ _id: { $in: ids } }).select('orderNumber').lean();
  const numberOf = new Map(found.map((o) => [String(o._id), o.orderNumber]));

  let confirmed = 0;
  const failed = [];
  // One after another: a handful of orders, and the results stay easy to follow.
  for (const id of ids) {
    try {
      await updateOrderStatus(adminId, id, { status: ORDER_STATUS.confirmed });
      confirmed += 1;
    } catch (error) {
      if (!(error instanceof AppError)) throw error; // a real fault, not "this order can't be confirmed"
      failed.push({ id, orderNumber: numberOf.get(id) ?? null, reason: error.message });
    }
  }
  return { confirmed, failed };
};

// Add or correct the courier / tracking number after the fact.
const updateShipment = async (orderId, { courier, trackingNumber }) => {
  const set = {};
  if (courier) set['shipment.courier'] = courier;
  if (trackingNumber) set['shipment.trackingNumber'] = trackingNumber;

  // Atomic: only updates if the order is (still) in a status where shipment details make sense.
  const updated = await Order.findOneAndUpdate(
    { _id: orderId, status: { $in: SHIPMENT_EDITABLE_STATUSES } },
    { $set: set },
    { returnDocument: 'after', runValidators: true },
  );
  if (updated) return updated;

  const order = await Order.findById(orderId).select('status');
  if (!order) throw new AppError(httpStatus.NOT_FOUND, 'Order not found');
  throw new AppError(httpStatus.BAD_REQUEST, `Courier details can't be set on a ${order.status} order`);
};

export const OrderServices = {
  createOrder,
  getMyOrders,
  getOrderById,
  cancelMyOrder,
  getAllOrders,
  updateOrderStatus,
  bulkConfirm,
  updateShipment,
  expireUnpaidOnlineOrders,
};
