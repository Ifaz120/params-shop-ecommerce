// SERVICE = business logic + database work. Knows nothing about req/res.
// The dashboard has no collection of its own: it only reads orders, products and settings.
import { Order } from '../order/order.model.js';
import { ORDER_STATUS, STOCK_RELEASING_STATUSES } from '../order/order.constant.js';
import { Product } from '../product/product.model.js';
import { SettingsServices } from '../settings/settings.service.js';
import { LOW_STOCK_LIST_LIMIT, OVERVIEW_LIST_LIMIT } from './dashboard.constant.js';
import { startOfShopDay } from './dashboard.utils.js';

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
const getAwaitingConfirmation = async () => {
  const filter = { status: ORDER_STATUS.pending };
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

export const DashboardServices = { getOverview };
