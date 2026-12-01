import { SHOP_UTC_OFFSET_HOURS } from './dashboard.constant.js';

const HOUR = 60 * 60 * 1000;
export const DAY = 24 * HOUR;

// "+06:00", the form MongoDB's date operators expect.
export const SHOP_TIMEZONE = `+${String(SHOP_UTC_OFFSET_HOURS).padStart(2, '0')}:00`;

// The calendar date in Dhaka, e.g. "2026-11-30". Same format as the $dateToString in the service.
export const shopDateKey = (date) =>
  new Date(date.getTime() + SHOP_UTC_OFFSET_HOURS * HOUR).toISOString().slice(0, 10);

// The moment today started in Dhaka, as a normal Date (stored in UTC like everything in MongoDB).
// e.g. now = 2026-11-30 03:00 UTC (09:00 Dhaka) -> 2026-11-29 18:00 UTC (= 00:00 Dhaka on the 30th)
export const startOfShopDay = (now = new Date()) => {
  const shopTime = new Date(now.getTime() + SHOP_UTC_OFFSET_HOURS * HOUR); // shift so the UTC fields read Dhaka time
  shopTime.setUTCHours(0, 0, 0, 0); // midnight
  return new Date(shopTime.getTime() - SHOP_UTC_OFFSET_HOURS * HOUR); // shift back
};

// The time ranges analytics compares. "7 days" = today and the 6 days before it (Dhaka days).
// The previous range is shifted back by exactly 7 days, so it also stops at this time of day:
// comparing a half-finished today with a full day would always look like a drop.
export const analyticsRange = (days, now = new Date()) => {
  const from = new Date(startOfShopDay(now).getTime() - (days - 1) * DAY);
  return {
    from,
    to: now,
    previousFrom: new Date(from.getTime() - days * DAY),
    previousTo: new Date(now.getTime() - days * DAY),
  };
};
