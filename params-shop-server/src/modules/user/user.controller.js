// CONTROLLER = reads req, calls the service, sends the response with sendResponse().
import { status as httpStatus } from 'http-status';
import sendResponse from '../../utils/sendResponse.js';
import { UserServices } from './user.service.js';

// req.user was set by the auth() middleware.

const getMe = async (req, res) => {
  const user = await UserServices.getMe(req.user._id);
  sendResponse(res, { message: 'Profile retrieved', data: user });
};

const updateMe = async (req, res) => {
  const user = await UserServices.updateMe(req.user._id, req.body);
  sendResponse(res, { message: 'Profile updated', data: user });
};

const addAddress = async (req, res) => {
  const addresses = await UserServices.addAddress(req.user._id, req.body);
  sendResponse(res, { statusCode: httpStatus.CREATED, message: 'Address added', data: addresses });
};

const updateAddress = async (req, res) => {
  const addresses = await UserServices.updateAddress(req.user._id, req.params.addressId, req.body);
  sendResponse(res, { message: 'Address updated', data: addresses });
};

const removeAddress = async (req, res) => {
  const addresses = await UserServices.removeAddress(req.user._id, req.params.addressId);
  sendResponse(res, { message: 'Address removed', data: addresses });
};

const getAllUsers = async (req, res) => {
  const { meta, data } = await UserServices.getAllUsers(req.query);
  sendResponse(res, { message: 'Users retrieved', meta, data });
};

const getUserById = async (req, res) => {
  const user = await UserServices.getUserById(req.params.id);
  sendResponse(res, { message: 'User retrieved', data: user });
};

const adminUpdateUser = async (req, res) => {
  const user = await UserServices.adminUpdateUser(req.user._id, req.params.id, req.body);
  sendResponse(res, { message: 'User updated', data: user });
};

export const UserControllers = { getMe, updateMe, addAddress, updateAddress, removeAddress, getAllUsers, getUserById, adminUpdateUser };
