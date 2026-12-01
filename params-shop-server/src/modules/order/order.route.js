// ROUTE = maps URL + HTTP method -> [middlewares...] -> controller.
import { Router } from 'express';
import auth from '../../middlewares/auth.js';
import validateRequest from '../../middlewares/validateRequest.js';
import { USER_ROLE } from '../user/user.constant.js';
import { OrderValidations } from './order.validation.js';
import { OrderControllers } from './order.controller.js';

const router = Router();

// --- Logged-in customer ---
router.post('/', auth(), validateRequest(OrderValidations.createOrderSchema), OrderControllers.createOrder);
// "/my-orders" must come BEFORE "/:id".
router.get('/my-orders', auth(), validateRequest(OrderValidations.getMyOrdersSchema), OrderControllers.getMyOrders);
router.get('/:id', auth(), validateRequest(OrderValidations.orderIdSchema), OrderControllers.getOrderById); // owner or admin
router.patch('/:id/cancel', auth(), validateRequest(OrderValidations.cancelMyOrderSchema), OrderControllers.cancelMyOrder);

// --- Admin only ---
router.get(
  '/',
  auth(USER_ROLE.admin),
  validateRequest(OrderValidations.getAllOrdersSchema),
  OrderControllers.getAllOrders,
);
router.post(
  '/bulk-confirm',
  auth(USER_ROLE.admin),
  validateRequest(OrderValidations.bulkConfirmSchema),
  OrderControllers.bulkConfirm,
);
router.patch(
  '/:id/status',
  auth(USER_ROLE.admin),
  validateRequest(OrderValidations.updateOrderStatusSchema),
  OrderControllers.updateOrderStatus,
);

router.patch(
  '/:id/shipment',
  auth(USER_ROLE.admin),
  validateRequest(OrderValidations.updateShipmentSchema),
  OrderControllers.updateShipment,
);

export const OrderRoutes = router;
