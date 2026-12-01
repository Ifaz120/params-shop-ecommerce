// CONTROLLER = reads req, calls the service, sends the response with sendResponse().
import { status as httpStatus } from 'http-status';
import sendResponse from '../../utils/sendResponse.js';
import { OrderServices } from './order.service.js';

const createOrder = async (req, res) => {
  const order = await OrderServices.createOrder(req.user._id, req.body);
  sendResponse(res, { statusCode: httpStatus.CREATED, message: 'Order placed', data: order });
};

const getMyOrders = async (req, res) => {
  const { meta, data } = await OrderServices.getMyOrders(req.user._id, req.query);
  sendResponse(res, { message: 'Orders retrieved', meta, data });
};

const getOrderById = async (req, res) => {
  const order = await OrderServices.getOrderById(req.user, req.params.id);
  sendResponse(res, { message: 'Order retrieved', data: order });
};

const cancelMyOrder = async (req, res) => {
  const order = await OrderServices.cancelMyOrder(req.user._id, req.params.id, req.body?.reason);
  sendResponse(res, { message: 'Order cancelled', data: order });
};

const getAllOrders = async (req, res) => {
  const { meta, data } = await OrderServices.getAllOrders(req.query);
  sendResponse(res, { message: 'Orders retrieved', meta, data });
};

const updateOrderStatus = async (req, res) => {
  const order = await OrderServices.updateOrderStatus(req.user._id, req.params.id, req.body);
  sendResponse(res, { message: `Order marked as ${order.status}`, data: order });
};

const bulkConfirm = async (req, res) => {
  const result = await OrderServices.bulkConfirm(req.user._id, req.body.ids);
  sendResponse(res, { message: `${result.confirmed} confirmed`, data: result });
};

const updateShipment = async (req, res) => {
  const order = await OrderServices.updateShipment(req.params.id, req.body);
  sendResponse(res, { message: 'Shipment details updated', data: order });
};

export const OrderControllers = {
  createOrder,
  getMyOrders,
  getOrderById,
  cancelMyOrder,
  getAllOrders,
  updateOrderStatus,
  bulkConfirm,
  updateShipment,
};
