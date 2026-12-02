// SERVICE = business logic + database work. Knows nothing about req/res.
// The dashboard has no collection of its own: it only reads orders, products and settings.
import { Order } from '../order/order.model.js';
import { ORDER_STATUS, ORDER_STATUSES, PAYMENT_METHOD, STOCK_RELEASING_STATUSES } from '../order/order.constant.js';
import { Product } from '../product/product.model.js';
import { SettingsServices } from '../settings/settings.service.js';
import { Category } from '../category/category.model.js';
import { User } from '../user/user.model.js';
import {
  ANALYTICS_LIST_LIMIT,
  DEFAULT_ANALYTICS_PERIOD,
  LOW_STOCK_LIST_LIMIT,
  OVERVIEW_LIST_LIMIT,
} from './dashboard.constant.js';
import { analyticsRange, DAY, SHOP_TIMEZONE, shopDateKey, startOfShopDay } from './dashboard.utils.js';

// Orders placed since midnight (Dhaka), and what they are worth.
// Cancelled / returned orders are left out of both numbers: that money is not coming in.
// (Cash on Delivery: "revenue" = value of today's orders, not cash already collected.)
const getToday = async (now) => {
  const [row] = await Order.aggregate([
    { $match: { createdAt: { $gte: startOfShopDay(now) }, status: { $nin: STOCK_RELEASING_STATUSES } } },
    { $group: { _id: null, orders: { $sum: 1 }, revenue: { $sum: '$totalPrice' } } },
  ]);
  return { orders: row?.orders ?? 0, revenue: row?.revenue ?? 0 };
};

// Pending orders = the admin has to call the customer and confirm them. Oldest first: they've waited longest.
// An online order nobody has paid yet is NOT in this list: the shop can't confirm it until it is paid.
const getAwaitingConfirmation = async () => {
  const filter = {
    status: ORDER_STATUS.pending,
    $nor: [{ paymentMethod: PAYMENT_METHOD.online, paymentStatus: { $ne: 'paid' } }],
  };
  const [count, orders] = await Promise.all([
    Order.countDocuments(filter),
    Order.find(filter)
      .sort({ createdAt: 1 })
      .limit(OVERVIEW_LIST_LIMIT)
      .select('orderNumber deliveryAddress.fullName deliveryAddress.phone deliveryAddress.district totalPrice items.quantity createdAt')
      .lean(),
  ]);
  return {
    count,
    orders: orders.map((o) => ({
      _id: o._id,
      orderNumber: o.orderNumber,
      customerName: o.deliveryAddress.fullName,
      phone: o.deliveryAddress.phone,
      district: o.deliveryAddress.district,
      itemCount: o.items.reduce((sum, item) => sum + item.quantity, 0),
      totalPrice: o.totalPrice,
      createdAt: o.createdAt,
    })),
  };
};

// Variants on sale (product AND variant active) with stock at or below the threshold, emptiest first.
// Stock 0 counts too: sold out is the most urgent kind of low.
const getLowStock = async (threshold) => {
  const [result] = await Product.aggregate([
    { $match: { isActive: true } },
    { $unwind: '$variants' }, // one row per variant
    { $match: { 'variants.isActive': true, 'variants.stock': { $lte: threshold } } },
    {
      $facet: {
        total: [{ $count: 'count' }],
        variants: [
          { $sort: { 'variants.stock': 1, name: 1 } },
          { $limit: LOW_STOCK_LIST_LIMIT },
          {
            $project: {
              _id: 0,
              productId: '$_id',
              productName: '$name',
              slug: 1,
              variantId: '$variants._id',
              values: '$variants.values',
              sku: '$variants.sku',
              stock: '$variants.stock',
            },
          },
        ],
      },
    },
  ]);
  return {
    threshold,
    count: result.total[0]?.count ?? 0,
    // Same "M / Black" title the variant virtual gives (aggregate returns plain objects, no virtuals).
    variants: result.variants.map(({ values, ...v }) => ({ ...v, title: values.length ? values.join(' / ') : 'Default' })),
  };
};

// Everything the admin overview page shows, in one request.
const getOverview = async (now = new Date()) => {
  const settings = await SettingsServices.getSettings();
  const [today, awaitingConfirmation, lowStock] = await Promise.all([
    getToday(now),
    getAwaitingConfirmation(),
    getLowStock(settings.lowStockThreshold),
  ]);
  // generatedAt: the moment these numbers are true for (the page shows "Updated 3:05 pm" and "waiting 3 h" from it).
  return { generatedAt: now, currency: settings.currency, today, awaitingConfirmation, lowStock };
};

// ---------- Analytics ----------
// A "sale" is an order that is not cancelled or returned, dated by when it was PLACED (same rule as "today").
// So an old period can shrink later, if one of its orders gets cancelled or returned.
const salesBetween = (from, to) => ({ createdAt: { $gte: from, $lte: to }, status: { $nin: STOCK_RELEASING_STATUSES } });

const unitsInOrder = { $sum: '$items.quantity' };
const average = (revenue, orders) => (orders ? Math.round(revenue / orders) : 0); // whole taka
const percent = (part, whole) => (whole ? Math.round((part / whole) * 1000) / 10 : 0); // one decimal

const getTotals = async (from, to) => {
  const [row] = await Order.aggregate([
    { $match: salesBetween(from, to) },
    { $group: { _id: null, orders: { $sum: 1 }, revenue: { $sum: '$totalPrice' }, units: { $sum: unitsInOrder } } },
  ]);
  const { orders = 0, revenue = 0, units = 0 } = row ?? {};
  return { orders, revenue, units, averageOrderValue: average(revenue, orders) };
};

// One point per Dhaka day, INCLUDING days with no sales (a chart must show those as zero, not skip them).
const getSeries = async (from, to, days) => {
  const rows = await Order.aggregate([
    { $match: salesBetween(from, to) },
    {
      $group: {
        _id: { $dateToString: { format: '%Y-%m-%d', date: '$createdAt', timezone: SHOP_TIMEZONE } },
        orders: { $sum: 1 },
        revenue: { $sum: '$totalPrice' },
      },
    },
  ]);
  const byDate = new Map(rows.map((row) => [row._id, row]));
  return Array.from({ length: days }, (_, i) => {
    const date = shopDateKey(new Date(from.getTime() + i * DAY));
    return { date, orders: byDate.get(date)?.orders ?? 0, revenue: byDate.get(date)?.revenue ?? 0 };
  });
};

// Where all orders placed in the period stand now (cancelled and returned ones included).
const getStatusBreakdown = async (from, to) => {
  const rows = await Order.aggregate([
    { $match: { createdAt: { $gte: from, $lte: to } } },
    { $group: { _id: '$status', count: { $sum: 1 } } },
  ]);
  const counts = Object.fromEntries(ORDER_STATUSES.map((status) => [status, 0]));
  rows.forEach((row) => { counts[row._id] = row.count; });
  const placed = rows.reduce((sum, row) => sum + row.count, 0);
  return {
    placed,
    counts,
    cancelRate: percent(counts.cancelled, placed),
    // Only a shipped parcel can come back, so compare returns with parcels that reached an end.
    returnRate: percent(counts.returned, counts.delivered + counts.returned),
  };
};

// Units and money per product. Money = price paid x quantity, so delivery fees are not included.
const getProductSales = (from, to) =>
  Order.aggregate([
    { $match: salesBetween(from, to) },
    { $sort: { createdAt: 1 } }, // so $last picks the newest name
    { $unwind: '$items' },
    {
      $group: {
        _id: '$items.product',
        name: { $last: '$items.name' },
        quantity: { $sum: '$items.quantity' },
        revenue: { $sum: { $multiply: ['$items.price', '$items.quantity'] } },
      },
    },
    { $sort: { revenue: -1, quantity: -1, name: 1 } },
  ]);

// Product sales added up under their TOP-LEVEL category (Men, not Men > Clothing > T-shirts).
// Uses the product's category as it is today: orders don't keep a copy of it.
const getCategorySales = async (productSales) => {
  const [products, categories] = await Promise.all([
    Product.find({ _id: { $in: productSales.map((row) => row._id) } }).select('category').lean(),
    Category.find().select('name parent').lean(),
  ]);
  const categoryById = new Map(categories.map((c) => [String(c._id), c]));
  const categoryOfProduct = new Map(products.map((p) => [String(p._id), String(p.category)]));

  const topCategory = (id) => {
    let category = categoryById.get(id);
    while (category?.parent) category = categoryById.get(String(category.parent));
    return category;
  };

  const totals = new Map();
  for (const row of productSales) {
    const category = topCategory(categoryOfProduct.get(String(row._id)));
    const key = category ? String(category._id) : 'none'; // product no longer in the database
    const total = totals.get(key) ?? { categoryId: category?._id ?? null, name: category?.name ?? 'Other', quantity: 0, revenue: 0 };
    total.quantity += row.quantity;
    total.revenue += row.revenue;
    totals.set(key, total);
  }
  return [...totals.values()].sort((a, b) => b.revenue - a.revenue || a.name.localeCompare(b.name));
};

const getDistrictSales = (from, to) =>
  Order.aggregate([
    { $match: salesBetween(from, to) },
    { $group: { _id: '$deliveryAddress.district', orders: { $sum: 1 }, revenue: { $sum: '$totalPrice' } } },
    { $sort: { revenue: -1, _id: 1 } },
    { $limit: ANALYTICS_LIST_LIMIT },
    { $project: { _id: 0, district: '$_id', orders: 1, revenue: 1 } },
  ]);

// Who bought in the period. "Returning" = had already bought before the period started; everyone else is "new".
const getCustomers = async (from, to) => {
  const buyers = await Order.aggregate([
    { $match: salesBetween(from, to) },
    { $group: { _id: '$user', orders: { $sum: 1 }, spent: { $sum: '$totalPrice' } } },
    { $sort: { spent: -1, _id: 1 } },
  ]);
  const top = buyers.slice(0, ANALYTICS_LIST_LIMIT);
  const [earlierBuyers, users] = await Promise.all([
    Order.distinct('user', {
      user: { $in: buyers.map((b) => b._id) },
      createdAt: { $lt: from },
      status: { $nin: STOCK_RELEASING_STATUSES },
    }),
    User.find({ _id: { $in: top.map((b) => b._id) } }).select('name').lean(),
  ]);
  const nameById = new Map(users.map((u) => [String(u._id), u.name]));
  return {
    buyers: buyers.length,
    newBuyers: buyers.length - earlierBuyers.length,
    returningBuyers: earlierBuyers.length,
    top: top.map((b) => ({ userId: b._id, name: nameById.get(String(b._id)) ?? 'Unknown', orders: b.orders, spent: b.spent })),
  };
};

// Everything the analytics screen shows for one period, in one request.
const getAnalytics = async (days = DEFAULT_ANALYTICS_PERIOD, now = new Date()) => {
  const { from, to, previousFrom, previousTo } = analyticsRange(days, now);
  const [settings, totals, previous, series, status, productSales, districts, customers] = await Promise.all([
    SettingsServices.getSettings(),
    getTotals(from, to),
    getTotals(previousFrom, previousTo),
    getSeries(from, to, days),
    getStatusBreakdown(from, to),
    getProductSales(from, to),
    getDistrictSales(from, to),
    getCustomers(from, to),
  ]);
  return {
    generatedAt: now,
    currency: settings.currency,
    period: { days, from, to },
    totals,
    previous,
    series,
    status,
    topProducts: productSales
      .slice(0, ANALYTICS_LIST_LIMIT)
      .map(({ _id, ...row }) => ({ productId: _id, ...row })),
    categories: await getCategorySales(productSales),
    districts,
    customers,
  };
};

export const DashboardServices = { getOverview, getAnalytics };
