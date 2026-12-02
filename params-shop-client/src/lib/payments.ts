// Starting an online payment. The server reads the amount from the order; we only say WHICH order.
import { ApiError } from './api';
import { authFetch } from './session';

// The gateway's payment page address for this order. Throws (ApiError) if the server refuses.
export async function startPayment(orderId: string): Promise<string> {
  const { data } = await authFetch<{ paymentId: string; paymentUrl: string }>('/payments/initiate', {
    method: 'POST',
    body: { orderId },
  });
  // Only ever send the customer to a secure address.
  if (!/^https:\/\//i.test(data.paymentUrl)) throw new Error('Unexpected payment address');
  return data.paymentUrl;
}

// What the server puts in the address when the customer comes back from the gateway (?payment=...).
// 'error' is ours: checkout could not open the payment page at all (the order itself was placed).
export type PaymentResult = 'paid' | 'failed' | 'cancelled' | 'pending' | 'error';
export const readPaymentResult = (value: string | undefined): PaymentResult | null =>
  value === 'paid' || value === 'failed' || value === 'cancelled' || value === 'pending' || value === 'error' ? value : null;

// What to tell the customer when the payment page could not be opened. The server's own words are shown when it
// gave a clear reason (400s, and 502 / 503 such as "Online payment is not set up on the server yet"); otherwise a general line.
export const paymentErrorMessage = (error: unknown) =>
  error instanceof ApiError && error.status > 0 && (error.status < 500 || error.status === 502 || error.status === 503)
    ? error.message
    : 'The payment page could not be opened. Please try again.';
