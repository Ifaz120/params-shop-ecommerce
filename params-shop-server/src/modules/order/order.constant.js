export const ORDER_STATUS = ['pending', 'processing', 'shipped', 'delivered', 'cancelled'];
export const PAYMENT_STATUS = ['unpaid', 'paid', 'failed', 'refunded'];
export const PAYMENT_METHOD = ['cod', 'online']; // cod = cash on delivery

// Which status can move to which. Anything not listed here is rejected,
// e.g. you can't go from "delivered" back to "pending", or skip from "pending" to "delivered".
export const ORDER_STATUS_TRANSITIONS = {
  pending: ['processing', 'cancelled'],
  processing: ['shipped', 'cancelled'],
  shipped: ['delivered'],
  delivered: [],
  cancelled: [],
};

// Customers may cancel only before the shop starts working on the order.
export const CUSTOMER_CANCELLABLE_STATUSES = ['pending'];

// Shipping: free when the items cost at least this much, otherwise a flat fee.
export const FREE_SHIPPING_THRESHOLD = 50;
export const SHIPPING_FEE = 5;
