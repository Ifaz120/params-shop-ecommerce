// Starting an online payment. The server reads the amount from the order; we only say WHICH order.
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
export type PaymentResult = 'paid' | 'failed' | 'cancelled' | 'pending';
export const readPaymentResult = (value: string | undefined): PaymentResult | null =>
  value === 'paid' || value === 'failed' || value === 'cancelled' || value === 'pending' ? value : null;
