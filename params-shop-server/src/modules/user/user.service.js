// SERVICE = business logic + database work. Knows nothing about req/res.
import { status as httpStatus } from 'http-status';
import AppError from '../../errors/AppError.js';
import escapeRegex from '../../utils/escapeRegex.js';
import { Order } from '../order/order.model.js';
import { User } from './user.model.js';
import { MAX_SAVED_ADDRESSES, RECENT_ORDERS, USER_ROLE } from './user.constant.js';

const getMe = async (userId) => User.findById(userId);

const updateMe = async (userId, payload) =>
  User.findByIdAndUpdate(userId, payload, {
    returnDocument: 'after', // return the UPDATED document, not the old one
    runValidators: true, // run schema validators on updates too (off by default!)
  });

const addAddress = async (userId, address) => {
  const user = await User.findById(userId);
  if (user.addresses.length >= MAX_SAVED_ADDRESSES) {
    throw new AppError(httpStatus.CONFLICT, `You can save up to ${MAX_SAVED_ADDRESSES} addresses. Delete one first.`);
  }

  // The first address is always the default. If the new one is marked default,
  // the others lose their default flag (only one default at a time).
  const makeDefault = address.isDefault || user.addresses.length === 0;
  if (makeDefault) user.addresses.forEach((a) => (a.isDefault = false));

  user.addresses.push({ ...address, isDefault: makeDefault });
  await user.save();
  return user.addresses;
};

const updateAddress = async (userId, addressId, changes) => {
  const user = await User.findById(userId);
  const address = user.addresses.id(addressId);
  if (!address) throw new AppError(httpStatus.NOT_FOUND, 'Address not found');

  const { isDefault, ...fields } = changes;
  address.set(fields);
  if (isDefault) user.addresses.forEach((a) => (a.isDefault = a._id.equals(address._id)));

  await user.save();
  return user.addresses;
};

const removeAddress = async (userId, addressId) => {
  const user = await User.findById(userId);
  const address = user.addresses.id(addressId); // Mongoose helper to find a subdocument by _id
  if (!address) throw new AppError(httpStatus.NOT_FOUND, 'Address not found');

  const wasDefault = address.isDefault;
  address.deleteOne();
  if (wasDefault && user.addresses.length > 0) user.addresses[0].isDefault = true;

  await user.save();
  return user.addresses;
};

// Admin: list users with search + pagination.  GET /users?search=john&role=customer&blocked=true&page=2
const getAllUsers = async (query) => {
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 10, 1), 100);
  const skip = (page - 1) * limit;

  const filter = { isDeleted: false };
  if (query.search) {
    // Escape regex special characters so user input can't break the query.
    const text = String(query.search).trim();
    const search = escapeRegex(text);
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];
    // Customers usually phone the shop: "+880 1712-345678" finds 01712345678,
    // whether it is the profile number or one of the saved addresses.
    const digits = text.replace(/[\s-]/g, '').replace(/^\+?88(?=01)/, '');
    if (/^\d{3,}$/.test(digits)) {
      filter.$or.push({ phone: { $regex: digits } }, { 'addresses.phone': { $regex: digits } });
    }
  }
  if (query.role) filter.role = query.role;
  if (query.blocked === 'true') filter.isBlocked = true;

  // Run both queries at the same time.
  const [users, total] = await Promise.all([
    User.find(filter).sort({ createdAt: -1 }).skip(skip).limit(limit),
    User.countDocuments(filter),
  ]);

  return {
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    data: users,
  };
};

// Admin: one user with their order record. For Cash on Delivery the number of cancelled and
// returned parcels matters: it shows who is likely to refuse a delivery.
const getUserById = async (userId) => {
  const user = await User.findOne({ _id: userId, isDeleted: false });
  if (!user) throw new AppError(httpStatus.NOT_FOUND, 'User not found');

  const [groups, recentOrders] = await Promise.all([
    Order.aggregate([
      { $match: { user: user._id } },
      { $group: { _id: '$status', count: { $sum: 1 }, value: { $sum: '$totalPrice' } } },
    ]),
    Order.find({ user: user._id })
      .sort({ createdAt: -1 })
      .limit(RECENT_ORDERS)
      .select('orderNumber status totalPrice createdAt'),
  ]);
  const of = (status) => groups.find((g) => g._id === status);

  return {
    ...user.toJSON(),
    orderStats: {
      total: groups.reduce((n, g) => n + g.count, 0),
      delivered: of('delivered')?.count ?? 0,
      deliveredValue: of('delivered')?.value ?? 0,
      cancelled: of('cancelled')?.count ?? 0,
      returned: of('returned')?.count ?? 0,
    },
    recentOrders,
  };
};

// Admin: change role / block a user.
const adminUpdateUser = async (currentAdminId, targetUserId, payload) => {
  if (currentAdminId.toString() === targetUserId) {
    throw new AppError(httpStatus.BAD_REQUEST, 'You cannot change your own role or status');
  }

  // Admins log in with a password. A Google customer has none, so as an admin they could never get in.
  if (payload.role === USER_ROLE.admin && !(await User.exists({ _id: targetUserId, password: { $exists: true } }))) {
    const exists = await User.exists({ _id: targetUserId, isDeleted: false });
    if (exists) throw new AppError(httpStatus.CONFLICT, 'This account has no password, so it cannot be made an admin');
  }

  const user = await User.findOneAndUpdate({ _id: targetUserId, isDeleted: false }, payload, {
    returnDocument: 'after',
    runValidators: true,
  });
  if (!user) throw new AppError(httpStatus.NOT_FOUND, 'User not found');
  return user;
};

export const UserServices = { getMe, updateMe, addAddress, updateAddress, removeAddress, getAllUsers, getUserById, adminUpdateUser };
