// CONTROLLER = reads req, calls the service, sends the response with sendResponse().
import sendResponse from '../../utils/sendResponse.js';
import { PaymentServices } from './payment.service.js';
import { PAYMENT_OUTCOME } from './payment.constant.js';

const initiatePayment = async (req, res) => {
  const data = await PaymentServices.initiatePayment(req.user, req.body.orderId);
  sendResponse(res, { message: 'Payment started', data });
};

// The gateway sends the customer's browser back with a form POST. We answer with a redirect to the client (303 =
// "now GET this page"), so reloading the order page never re-sends the form.
const goBack = (res, result) => res.redirect(303, PaymentServices.clientReturnUrl(result));

const paymentSuccess = async (req, res) => goBack(res, await PaymentServices.confirmPayment(req.body));
const paymentFail = async (req, res) => goBack(res, await PaymentServices.closeAttempt(req.body, PAYMENT_OUTCOME.failed));
const paymentCancel = async (req, res) => goBack(res, await PaymentServices.closeAttempt(req.body, PAYMENT_OUTCOME.cancelled));

// SSLCommerz's server-to-server confirmation. It only needs a 200; the result is already saved.
const paymentIpn = async (req, res) => {
  await PaymentServices.confirmPayment(req.body);
  res.status(200).json({ success: true });
};

const getOrderPayments = async (req, res) => {
  sendResponse(res, { message: 'Payments retrieved', data: await PaymentServices.getOrderPayments(req.params.orderId) });
};

const refundOrder = async (req, res) => {
  const data = await PaymentServices.refundOrder(req.user._id, req.params.orderId, req.body?.reason);
  sendResponse(res, { message: 'Refund started', data });
};

const checkRefund = async (req, res) => {
  sendResponse(res, { message: 'Refund status updated', data: await PaymentServices.checkRefund(req.params.orderId) });
};

export const PaymentControllers = {
  initiatePayment,
  paymentSuccess,
  paymentFail,
  paymentCancel,
  paymentIpn,
  getOrderPayments,
  refundOrder,
  checkRefund,
};
