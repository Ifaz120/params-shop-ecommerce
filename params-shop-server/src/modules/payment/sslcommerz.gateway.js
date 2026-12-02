// GATEWAY = the only file that talks to SSLCommerz over the network. Business rules live in payment.service.js,
// so tests can replace this one function and never touch the real gateway.
import config from '../../config/index.js';
import { GATEWAY_TIMEOUT_MS, SSLCOMMERZ_REFUND_URL, SSLCOMMERZ_SESSION_URL, SSLCOMMERZ_VALIDATION_URL } from './payment.constant.js';

export const isGatewayConfigured = () => Boolean(config.sslcommerz.storeId && config.sslcommerz.storePassword);

// Asks SSLCommerz for a payment page. Returns { gatewayUrl, sessionKey }; throws if the gateway says no.
// `fields` are the order/customer details (amount in whole taka). Callback URLs are where the customer's
// browser (success / fail / cancel) and SSLCommerz's server (IPN) are sent afterwards.
export const createSession = async ({ transactionId, amount, currency, productName, customer, urls }) => {
  const { storeId, storePassword, isLive } = config.sslcommerz;
  const body = new URLSearchParams({
    store_id: storeId,
    store_passwd: storePassword,
    total_amount: String(amount),
    currency,
    tran_id: transactionId,
    success_url: urls.success,
    fail_url: urls.fail,
    cancel_url: urls.cancel,
    ipn_url: urls.ipn,
    cus_name: customer.name,
    cus_email: customer.email,
    cus_phone: customer.phone,
    cus_add1: customer.address,
    cus_city: customer.city,
    cus_postcode: '1000', // not collected by the shop; the gateway insists on a value
    cus_country: 'Bangladesh',
    shipping_method: 'NO', // delivery is handled by the shop, not the gateway
    product_name: productName,
    product_category: 'general',
    product_profile: 'general',
  });

  const response = await fetch(isLive ? SSLCOMMERZ_SESSION_URL.live : SSLCOMMERZ_SESSION_URL.sandbox, {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body,
    signal: AbortSignal.timeout(GATEWAY_TIMEOUT_MS),
  });
  const result = await response.json();

  if (result?.status !== 'SUCCESS' || !result.GatewayPageURL) {
    throw new Error(result?.failedreason || `Gateway answered "${result?.status ?? response.status}"`);
  }
  return { gatewayUrl: result.GatewayPageURL, sessionKey: result.sessionkey ?? null };
};

// Asks SSLCommerz whether a payment (identified by the val_id from the callback) really happened.
// Returns their answer as is; the caller decides whether it matches the order.
export const validatePayment = async (valId) => {
  const { storeId, storePassword, isLive } = config.sslcommerz;
  const query = new URLSearchParams({ val_id: valId, store_id: storeId, store_passwd: storePassword, format: 'json' });
  const response = await fetch(`${isLive ? SSLCOMMERZ_VALIDATION_URL.live : SSLCOMMERZ_VALIDATION_URL.sandbox}?${query}`, {
    signal: AbortSignal.timeout(GATEWAY_TIMEOUT_MS),
  });
  return response.json();
};

const refundUrl = (params) => {
  const { storeId, storePassword, isLive } = config.sslcommerz;
  const query = new URLSearchParams({ ...params, store_id: storeId, store_passwd: storePassword, format: 'json' });
  return `${isLive ? SSLCOMMERZ_REFUND_URL.live : SSLCOMMERZ_REFUND_URL.sandbox}?${query}`;
};

// Asks SSLCommerz to give the money of one payment back. Returns { accepted, refundRefId, reason }.
// Asking again for the same payment is safe: the gateway answers "Already refund initiated!" with the same reference.
export const requestRefund = async ({ bankTransactionId, amount, remarks, reference }) => {
  const response = await fetch(
    refundUrl({ bank_tran_id: bankTransactionId, refund_amount: String(amount), refund_remarks: remarks, refe_id: reference, v: '1' }),
    { signal: AbortSignal.timeout(GATEWAY_TIMEOUT_MS) },
  );
  const result = await response.json();
  const accepted = Boolean(result?.refund_ref_id) && ['success', 'processing'].includes(result?.status);
  return { accepted, refundRefId: result?.refund_ref_id ?? null, reason: result?.errorReason || result?.status || 'No answer' };
};

// "How is this refund going?" -> 'refunded' | 'processing' | 'cancelled' (SSLCommerz's own words).
export const queryRefund = async (refundRefId) => {
  const response = await fetch(refundUrl({ refund_ref_id: refundRefId }), { signal: AbortSignal.timeout(GATEWAY_TIMEOUT_MS) });
  const result = await response.json();
  return { status: result?.status ?? null, refundedOn: result?.refunded_on ?? null };
};
