// SERVICE = business logic + database work. Knows nothing about req/res.
// Inventory has no collection of its own: stock lives on the product's variants.
import { status as httpStatus } from 'http-status';
import AppError from '../../errors/AppError.js';
import escapeRegex from '../../utils/escapeRegex.js';
import { Product } from '../product/product.model.js';
import { Order } from '../order/order.model.js';
import { STOCK_RELEASING_STATUSES } from '../order/order.constant.js';
import { SettingsServices } from '../settings/settings.service.js';
import { DAY } from '../dashboard/dashboard.utils.js';
import { INVENTORY_PAGE_SIZE, SOLD_WINDOW_DAYS } from './inventory.constant.js';

// Units sold per variant lately (cancelled / returned orders are not sales).
const soldSince = async (since) => {
  const rows = await Order.aggregate([
    { $match: { createdAt: { $gte: since }, status: { $nin: STOCK_RELEASING_STATUSES } } },
    { $unwind: '$items' },
    { $group: { _id: '$items.variant', sold: { $sum: '$items.quantity' } } },
  ]);
  return new Map(rows.map((row) => [String(row._id), row]));
};

// One row per variant, emptiest first.
const getInventory = async (query, now = new Date()) => {
  const view = query.view ?? 'all';
  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || INVENTORY_PAGE_SIZE;
  const since = new Date(now.getTime() - SOLD_WINDOW_DAYS * DAY);
  const [settings, sales] = await Promise.all([SettingsServices.getSettings(), soldSince(since)]);
  const threshold = settings.lowStockThreshold;

  const onSale = { isActive: true, 'variants.isActive': true };
  const filters = {
    all: {},
    low: { ...onSale, 'variants.stock': { $lte: threshold } },
    out: { ...onSale, 'variants.stock': 0 },
    unsold: {
      ...onSale,
      'variants.stock': { $gt: 0 },
      'variants._id': { $nin: [...sales.values()].map((row) => row._id) },
      createdAt: { $lt: since }, // a product added last week hasn't had a fair chance
    },
  };

  const search = query.search ? { $regex: escapeRegex(query.search), $options: 'i' } : null;

  const [result] = await Product.aggregate([
    { $unwind: '$variants' },
    ...(search ? [{ $match: { $or: [{ name: search }, { brand: search }, { 'variants.sku': search }] } }] : []),
    {
      $facet: {
        // how many each view holds, for the filter buttons
        ...Object.fromEntries(Object.entries(filters).map(([name, filter]) => [name, [{ $match: filter }, { $count: 'n' }]])),
        rows: [
          { $match: filters[view] },
          { $sort: { 'variants.stock': 1, name: 1, 'variants._id': 1 } }, // _id: same order on every page
          { $skip: (page - 1) * limit },
          { $limit: limit },
          { $project: { name: 1, isActive: 1, variant: '$variants', image: { $first: '$images' } } },
        ],
      },
    },
  ]);

  const counts = Object.fromEntries(Object.keys(filters).map((name) => [name, result[name][0]?.n ?? 0]));
  const total = counts[view];

  return {
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    data: {
      threshold,
      soldWindowDays: SOLD_WINDOW_DAYS,
      counts,
      variants: result.rows.map(({ _id, name, isActive, variant, image }) => ({
        productId: _id,
        productName: name,
        image: image ?? null,
        variantId: variant._id,
        title: variant.values.length ? variant.values.join(' / ') : 'Default',
        sku: variant.sku,
        price: variant.finalPrice,
        stock: variant.stock,
        sold: sales.get(String(variant._id))?.sold ?? 0,
        onSale: isActive && variant.isActive,
      })),
    },
  };
};

// Sets one variant's stock, but ONLY if it still is what the admin saw. Checkout changes stock while
// the page is open; writing blindly would silently undo that sale. The check and the write are one
// atomic update, so nothing can slip in between.
const setStock = async (variantId, { stock, expectedStock }) => {
  const result = await Product.updateOne(
    { variants: { $elemMatch: { _id: variantId, stock: expectedStock } } },
    { $set: { 'variants.$.stock': stock } },
    { runValidators: true },
  );
  if (result.matchedCount) return { variantId, stock };

  const product = await Product.findOne({ 'variants._id': variantId }).select('variants');
  if (!product) throw new AppError(httpStatus.NOT_FOUND, 'Variant not found');
  throw new AppError(
    httpStatus.CONFLICT,
    `Stock changed to ${product.variants.id(variantId).stock} while you were editing. Check the number and save again`,
  );
};

export const InventoryServices = { getInventory, setStock };
