// ROUTE = maps URL + HTTP method -> [middlewares...] -> controller.
import { Router } from 'express';
import auth from '../../middlewares/auth.js';
import validateRequest from '../../middlewares/validateRequest.js';
import { USER_ROLE } from '../user/user.constant.js';
import { PaymentValidations } from './payment.validation.js';
import { PaymentControllers } from './payment.controller.js';

const router = Router();

router.post('/initiate', auth(), validateRequest(PaymentValidations.initiatePaymentSchema), PaymentControllers.initiatePayment);

// --- Called by the payment gateway, so no login. They are safe because nothing here is trusted as sent:
// a payment only counts after we ask SSLCommerz ourselves (see PaymentServices.confirmPayment).
router.post('/success', PaymentControllers.paymentSuccess); // customer's browser comes back
router.post('/fail', PaymentControllers.paymentFail);
router.post('/cancel', PaymentControllers.paymentCancel);
router.post('/ipn', PaymentControllers.paymentIpn); // SSLCommerz's server tells us directly

// --- Admin only: see an order's payments, refund a paid online order that was cancelled or returned ---
router.get('/orders/:orderId', auth(USER_ROLE.admin), validateRequest(PaymentValidations.orderPaymentsSchema), PaymentControllers.getOrderPayments);
router.post('/orders/:orderId/refund', auth(USER_ROLE.admin), validateRequest(PaymentValidations.refundSchema), PaymentControllers.refundOrder);
router.post('/orders/:orderId/refund/check', auth(USER_ROLE.admin), validateRequest(PaymentValidations.orderPaymentsSchema), PaymentControllers.checkRefund);

export const PaymentRoutes = router;
