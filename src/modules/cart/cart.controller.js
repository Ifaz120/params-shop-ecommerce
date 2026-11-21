// CONTROLLER = reads req, calls the service, sends the response with sendResponse().
// Every cart endpoint responds with the full, up-to-date cart: { items, summary }.
import sendResponse from '../../utils/sendResponse.js';
import { CartServices } from './cart.service.js';

const getCart = async (req, res) => {
  const cart = await CartServices.getCart(req.user._id);
  sendResponse(res, { message: 'Cart retrieved', data: cart });
};

const addItem = async (req, res) => {
  const cart = await CartServices.addItem(req.user._id, req.body);
  sendResponse(res, { message: 'Item added to cart', data: cart });
};

const updateItemQuantity = async (req, res) => {
  const cart = await CartServices.updateItemQuantity(req.user._id, req.params.productId, req.body.quantity);
  sendResponse(res, { message: 'Cart updated', data: cart });
};

const removeItem = async (req, res) => {
  const cart = await CartServices.removeItem(req.user._id, req.params.productId);
  sendResponse(res, { message: 'Item removed from cart', data: cart });
};

const clearCart = async (req, res) => {
  const cart = await CartServices.clearCart(req.user._id);
  sendResponse(res, { message: 'Cart cleared', data: cart });
};

export const CartControllers = { getCart, addItem, updateItemQuantity, removeItem, clearCart };
