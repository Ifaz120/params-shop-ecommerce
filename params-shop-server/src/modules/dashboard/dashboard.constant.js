// Bangladesh has one time zone, UTC+6, and no daylight saving. "Today" for the shop means today in Dhaka,
// not today on the server (servers usually run in UTC, where the day starts at 6 am Dhaka time).
export const SHOP_UTC_OFFSET_HOURS = 6;

// How many rows each overview list shows. The full lists live on the admin orders / catalogue pages.
export const OVERVIEW_LIST_LIMIT = 5;
export const LOW_STOCK_LIST_LIMIT = 10;

// Analytics: the periods the admin can pick (in days, today included) and how long the "top" lists are.
export const ANALYTICS_PERIODS = [7, 30, 90];
export const DEFAULT_ANALYTICS_PERIOD = 30;
export const ANALYTICS_LIST_LIMIT = 5;
