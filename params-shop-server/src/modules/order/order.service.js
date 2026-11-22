// SERVICE = business logic + database work. Knows nothing about req/res.
import { status as httpStatus } from 'http-status';
import AppError from '../../errors/AppError.js';
import { USER_ROLE } from '../user/user.constant.js';
import { Product } from '../product/product.model.js';
import { CartServices } from '../cart/cart.service.js';
import { Order } from './order.model.js';
import {
  CUSTOMER_CANCELLABLE_STATUSES,
  FREE_SHIPPING_THRESHOLD,
  ORDER_STATUS_TRANSITIONS,
  SHIPPING_FEE,
} from './order.constant.js';

const roundMoney = (n) => Math.round(n * 100) / 100;

const calculateShipping = (itemsPrice) => (itemsPrice >= FREE_SHIPPING_THRESHOLD ? 0 : SHIPPING_FEE);

// ---------- Stock helpers ----------

// Takes stock for every item, ALL OR NOTHING.
// Each decrement is a single atomic update with a condition: "only if stock is still >= quantity".
// If two customers buy the last item at the same moment, MongoDB lets only one of them succeed.
// If any item fails, we give back what we already took (a "compensating" step), so stock stays correct.
const reserveStock = async (items) => {
  const reserved = [];
  for (const item of items) {
    const result = await Product.updateOne(
      { _id: item.product, isActive: true, stock: { $gte: item.quantity } },
      { $inc: { stock: -item.quantity } },
    );
    if (result.modifiedCount === 0) {
      await releaseStock(reserved);
      throw new AppError(
        httpStatus.CONFLICT,
        `${item.name} just sold out or changed. Please review your cart and try again`,
      );
    }
    reserved.push(item);
  }
};

// Gives stock back (failed order, or cancellation). If a product was deleted meanwhile, this is a no-op.
const releaseStock = async (items) => {
  await Promise.all(
    items.map((item) => Product.updateOne({ _id: item.product }, { $inc: { stock: item.quantity } })),
  );
};

// ---------- Customer ----------

const createOrder = async (userId, { shippingAddress, paymentMethod }) => {
  // 1. Read the cart with LIVE prices & stock (same view the cart page shows).
  const cart = await CartServices.getCart(userId);
  if (cart.items.length === 0) throw new AppError(httpStatus.BAD_REQUEST, 'Your cart is empty');
  if (cart.summary.hasIssues) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      'Some items in your cart are unavailable or low on stock. Please update your cart first',
    );
  }

  // 2. Snapshot each item: if prices change tomorrow, this order still shows what was paid.
  const items = cart.items.map(({ product, quantity }) => ({
    product: product._id,
    name: product.name,
    image: product.image ?? undefined,
    price: product.finalPrice,
    quantity,
  }));

  const itemsPrice = cart.summary.subtotal;
  const shippingPrice = calculateShipping(itemsPrice);

  // 3. Take the stock (all or nothing).
  await reserveStock(items);

  // 4. Save the order. If saving fails for any reason, give the stock back.
  let order;
  try {
    order = await Order.create({
      user: userId,
      items,
      shippingAddress,
      itemsPrice,
      shippingPrice,
      totalPrice: roundMoney(itemsPrice + shippingPrice),
      paymentMethod,
      // status 'pending' and paymentStatus 'unpaid' come from the model defaults.
    });
  } catch (err) {
    await releaseStock(items);
    throw err;
  }

  // 5. Empty the cart.
  await CartServices.clearCart(userId);
  return order;
};

const getMyOrders = async (userId, query) => {
  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 10;
  const filter = { user: userId };

  const [orders, total] = await Promise.all([
    Order.find(filter).sort({ createdAt: -1 }).skip((page - 1) * limit).limit(limit),
    Order.countDocuments(filter),
  ]);
  return { meta: { page, limit, total, totalPages: Math.ceil(total / limit) }, data: orders };
};

// Customers can only see their own orders; admins can see any.
// For someone else's order we answer 404 (not 403) so we don't reveal that the id exists.
const getOrderById = async (user, orderId) => {
  const filter = { _id: orderId };
  if (user.role !== USER_ROLE.admin) filter.user = user._id;

  const order = await Order.findOne(filter).populate('user', 'name email');
  if (!order) throw new AppError(httpStatus.NOT_FOUND, 'Order not found');
  return order;
};

// ---------- Status changes (shared) ----------

// Moves an order from its CURRENT status to `newStatus`, atomically.
// The update only matches if the status is still what we read. So if a customer and an admin
// cancel at the same moment, only one update wins, and stock is given back only once.
const transitionStatus = async (order, newStatus) => {
  const now = new Date();
  const set = { status: newStatus };
  if (newStatus === 'delivered') {
    set.deliveredAt = now;
    // Cash on delivery: the courier collected the money on delivery.
    if (order.paymentMethod === 'cod') {
      set.paymentStatus = 'paid';
      set.paidAt = now;
    }
  }
  if (newStatus === 'cancelled') set.cancelledAt = now;

  const updated = await Order.findOneAndUpdate({ _id: order._id, status: order.status }, set, {
    returnDocument: 'after',
    runValidators: true,
  });
  if (!updated) {
    throw new AppError(httpStatus.CONFLICT, 'Order was changed by someone else, please reload and try again');
  }

  if (newStatus === 'cancelled') await releaseStock(order.items);
  // TODO (Payment module): when a PAID online order is cancelled, start a refund.
  return updated;
};

const cancelMyOrder = async (userId, orderId) => {
  const order = await Order.findOne({ _id: orderId, user: userId });
  if (!order) throw new AppError(httpStatus.NOT_FOUND, 'Order not found');
  if (!CUSTOMER_CANCELLABLE_STATUSES.includes(order.status)) {
    throw new AppError(httpStatus.BAD_REQUEST, `A ${order.status} order can no longer be cancelled`);
  }
  return transitionStatus(order, 'cancelled');
};

// ---------- Admin ----------

const getAllOrders = async (query) => {
  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 20;
  const filter = {};
  if (query.status) filter.status = query.status;
  if (query.paymentStatus) filter.paymentStatus = query.paymentStatus;

  const [orders, total] = await Promise.all([
    Order.find(filter)
      .populate('user', 'name email')
      .sort({ createdAt: -1 })
      .skip((page - 1) * limit)
      .limit(limit),
    Order.countDocuments(filter),
  ]);
  return { meta: { page, limit, total, totalPages: Math.ceil(total / limit) }, data: orders };
};

const updateOrderStatus = async (orderId, newStatus) => {
  const order = await Order.findById(orderId);
  if (!order) throw new AppError(httpStatus.NOT_FOUND, 'Order not found');

  if (!ORDER_STATUS_TRANSITIONS[order.status].includes(newStatus)) {
    throw new AppError(httpStatus.BAD_REQUEST, `Cannot change order status from ${order.status} to ${newStatus}`);
  }
  // Online orders must be paid before the shop starts preparing them.
  if (newStatus === 'processing' && order.paymentMethod === 'online' && order.paymentStatus !== 'paid') {
    throw new AppError(httpStatus.BAD_REQUEST, 'This online order has not been paid yet');
  }
  return transitionStatus(order, newStatus);
};

export const OrderServices = {
  createOrder,
  getMyOrders,
  getOrderById,
  cancelMyOrder,
  getAllOrders,
  updateOrderStatus,
};
