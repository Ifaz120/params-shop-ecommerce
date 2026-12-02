export const PAYMENT_PROVIDER = { sslcommerz: 'sslcommerz' };

export const PAYMENT_RECORD_STATUS = { pending: 'pending', succeeded: 'succeeded', failed: 'failed', refunded: 'refunded' };

// SSLCommerz: the sandbox and the live gateway are two different addresses.
export const SSLCOMMERZ_SESSION_URL = {
  sandbox: 'https://sandbox.sslcommerz.com/gwprocess/v4/api.php',
  live: 'https://securepay.sslcommerz.com/gwprocess/v4/api.php',
};

// SSLCommerz's "is this payment real?" check. We call it ourselves; we never trust what arrives in a callback.
export const SSLCOMMERZ_VALIDATION_URL = {
  sandbox: 'https://sandbox.sslcommerz.com/validator/api/validationserverAPI.php',
  live: 'https://securepay.sslcommerz.com/validator/api/validationserverAPI.php',
};

// SSLCommerz's refund API (and the question "how is my refund going?") is one address, two ways of calling it.
export const SSLCOMMERZ_REFUND_URL = {
  sandbox: 'https://sandbox.sslcommerz.com/validator/api/merchantTransIDvalidationAPI.php',
  live: 'https://securepay.sslcommerz.com/validator/api/merchantTransIDvalidationAPI.php',
};
export const REFUND_STATUS = { requesting: 'requesting', processing: 'processing', refunded: 'refunded', failed: 'failed' };

// What the customer's browser is told when it comes back (shown by the client in step 36d).
export const PAYMENT_OUTCOME = { paid: 'paid', failed: 'failed', cancelled: 'cancelled', pending: 'pending' };

export const GATEWAY_TIMEOUT_MS = 15_000;
