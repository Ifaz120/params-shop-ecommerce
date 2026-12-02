// How orders are shown to customers. Plain values and functions, no React.
import type { Order, OrderStatus } from '../types/order';

export const STATUS_LABEL: Record<OrderStatus, string> = {
  pending: 'Waiting for confirmation',
  confirmed: 'Confirmed',
  shipped: 'On the way',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  returned: 'Returned',
};

// daisyUI badge colour for each status.
export const STATUS_BADGE: Record<OrderStatus, string> = {
  pending: 'badge-warning',
  confirmed: 'badge-info',
  shipped: 'badge-primary',
  delivered: 'badge-success',
  cancelled: 'badge-neutral',
  returned: 'badge-neutral',
};

// The normal journey of an order, for the progress bar.
export const ORDER_STEPS: OrderStatus[] = ['pending', 'confirmed', 'shipped', 'delivered'];

// Same rule as the server: customers may cancel only before the shop confirms.
export const canCancel = (status: OrderStatus) => status === 'pending';

// Bangladesh time, whatever the visitor's computer is set to. "27 Nov 2026, 3:05 pm"
const dateFormat = new Intl.DateTimeFormat('en-GB', {
  day: 'numeric',
  month: 'short',
  year: 'numeric',
  hour: 'numeric',
  minute: '2-digit',
  hour12: true,
  timeZone: 'Asia/Dhaka',
});
export const formatDate = (iso: string) => dateFormat.format(new Date(iso));

// How long an unpaid online order is kept before the server cancels it. Keep in step with
// ONLINE_PAYMENT_TIMEOUT_MINUTES in the server's order.constant.js.
export const ONLINE_PAYMENT_MINUTES = 30;

// An online order that still needs the customer's payment (the shop can't confirm it yet).
export const isAwaitingPayment = (order: Pick<Order, 'paymentMethod' | 'paymentStatus' | 'status'>) =>
  order.paymentMethod === 'online' && order.paymentStatus === 'unpaid' && order.status === 'pending';

// "Cash on Delivery · Not paid yet", "Online payment · Paid"...
export const paymentLabel = (order: Pick<Order, 'paymentMethod' | 'paymentStatus' | 'status'>) => {
  if (order.paymentMethod === 'cod') return `Cash on Delivery · ${order.paymentStatus === 'paid' ? 'Paid' : 'Not paid yet'}`;
  if (order.paymentStatus === 'paid') return 'Online payment · Paid';
  if (order.paymentStatus === 'refunded') return 'Online payment · Refunded';
  return `Online payment · ${order.status === 'cancelled' ? 'Not paid' : 'Waiting for payment'}`;
};
