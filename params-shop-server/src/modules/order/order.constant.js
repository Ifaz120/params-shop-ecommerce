export const ORDER_STATUS = {
  pending: 'pending', // placed by the customer, not yet confirmed by the shop
  confirmed: 'confirmed', // the shop checked with the customer (usually by phone) and will pack it
  shipped: 'shipped', // handed to the courier
  delivered: 'delivered', // the customer received it
  cancelled: 'cancelled', // stopped before shipping; stock goes back
  returned: 'returned', // came back after shipping (e.g. refused at the door); stock goes back
};
export const ORDER_STATUSES = Object.values(ORDER_STATUS);

export const PAYMENT_STATUS = ['unpaid', 'paid', 'failed', 'refunded'];
export const PAYMENT_METHOD = { cod: 'cod', online: 'online' }; // cod = Cash on Delivery
export const PAYMENT_METHODS = Object.values(PAYMENT_METHOD);

// Which status can move to which. Anything not listed here is rejected,
// e.g. you can't go from "delivered" back to "pending", or skip from "pending" to "shipped".
export const ORDER_STATUS_TRANSITIONS = {
  pending: ['confirmed', 'cancelled'],
  confirmed: ['shipped', 'cancelled'],
  shipped: ['delivered', 'returned'],
  delivered: [],
  cancelled: [],
  returned: [],
};

// These statuses put the items back on sale.
export const STOCK_RELEASING_STATUSES = ['cancelled', 'returned'];

// Customers may cancel only before the shop starts working on the order.
export const CUSTOMER_CANCELLABLE_STATUSES = ['pending'];

// Courier details can be filled in once the shop has confirmed the order.
export const SHIPMENT_EDITABLE_STATUSES = ['confirmed', 'shipped', 'delivered', 'returned'];

// The timestamp field set when an order reaches each status (also kept in statusHistory).
export const STATUS_TIMESTAMP_FIELD = {
  confirmed: 'confirmedAt',
  shipped: 'shippedAt',
  delivered: 'deliveredAt',
  cancelled: 'cancelledAt',
  returned: 'returnedAt',
};

// Order Numbers: "<prefix>-<10000 + n>" -> PS-10001, PS-10002, ...
export const ORDER_NUMBER_COUNTER = 'order';
export const ORDER_NUMBER_START = 10000;

// An online order that is still unpaid after this long is cancelled and its stock goes back on sale
// (otherwise a customer who walks away from the payment page would hold the items forever).
export const ONLINE_PAYMENT_TIMEOUT_MINUTES = 30;
// How often the server looks for such orders (it also looks once at start-up: a sleeping free host wakes up late).
export const EXPIRY_SWEEP_INTERVAL_MS = 5 * 60 * 1000;
