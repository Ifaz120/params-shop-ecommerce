// SERVICE = business logic + database work. Knows nothing about req/res.
import { status as httpStatus } from 'http-status';
import AppError from '../../errors/AppError.js';
import { User } from './user.model.js';
import { MAX_SAVED_ADDRESSES, USER_ROLE } from './user.constant.js';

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

// Admin: list users with search + pagination.  GET /users?search=john&page=2&limit=10
const getAllUsers = async (query) => {
  const page = Math.max(Number(query.page) || 1, 1);
  const limit = Math.min(Math.max(Number(query.limit) || 10, 1), 100);
  const skip = (page - 1) * limit;

  const filter = { isDeleted: false };
  if (query.search) {
    // Escape regex special characters so user input can't break the query.
    const search = String(query.search).replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { email: { $regex: search, $options: 'i' } },
    ];
  }
  if (query.role) filter.role = query.role;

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

export const UserServices = { getMe, updateMe, addAddress, updateAddress, removeAddress, getAllUsers, adminUpdateUser };
