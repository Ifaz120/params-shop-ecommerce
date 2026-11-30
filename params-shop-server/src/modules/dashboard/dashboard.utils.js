import { SHOP_UTC_OFFSET_HOURS } from './dashboard.constant.js';

const HOUR = 60 * 60 * 1000;

// The moment today started in Dhaka, as a normal Date (stored in UTC like everything in MongoDB).
// e.g. now = 2026-11-30 03:00 UTC (09:00 Dhaka) -> 2026-11-29 18:00 UTC (= 00:00 Dhaka on the 30th)
export const startOfShopDay = (now = new Date()) => {
  const shopTime = new Date(now.getTime() + SHOP_UTC_OFFSET_HOURS * HOUR); // shift so the UTC fields read Dhaka time
  shopTime.setUTCHours(0, 0, 0, 0); // midnight
  return new Date(shopTime.getTime() - SHOP_UTC_OFFSET_HOURS * HOUR); // shift back
};
