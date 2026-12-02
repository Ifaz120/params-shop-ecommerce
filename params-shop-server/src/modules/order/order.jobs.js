// JOB = work the server does on a timer, with nobody asking for it.
import { EXPIRY_SWEEP_INTERVAL_MS } from './order.constant.js';
import { OrderServices } from './order.service.js';

const sweep = async () => {
  try {
    const cancelled = await OrderServices.expireUnpaidOnlineOrders();
    if (cancelled > 0) console.log(`⏰ Cancelled ${cancelled} unpaid online order(s)`);
  } catch (error) {
    // A failed sweep must never crash the server; the next one tries again.
    console.error('Expiring unpaid orders failed:', error?.message ?? error);
  }
};

// Once now (a free host that slept wakes up with a backlog), then every few minutes.
export const startOrderExpiryJob = () => {
  sweep();
  return setInterval(sweep, EXPIRY_SWEEP_INTERVAL_MS).unref(); // unref: the timer alone never keeps the process alive
};
