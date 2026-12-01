// SERVICE = business logic + database work. Knows nothing about req/res.
// Each export is EVERYTHING (not one page of a list): filtering and sorting happen in the spreadsheet.
// It is all built in memory, which is fine for thousands of rows, not for millions.
import { Order } from '../order/order.model.js';
import { STOCK_RELEASING_STATUSES } from '../order/order.constant.js';
import { Product } from '../product/product.model.js';
import '../category/category.model.js'; // registers "Category" for populate
import { User } from '../user/user.model.js';
import { USER_ROLE } from '../user/user.constant.js';
import { shopDateKey } from '../dashboard/dashboard.utils.js';
import { shopDateTime, toCsv } from './export.utils.js';

const yesNo = (value) => (value ? 'Yes' : 'No');
const file = (name, columns, rows) => ({
  filename: `${name}-${shopDateKey(new Date())}.csv`,
  count: rows.length,
  csv: toCsv(columns, rows),
});

// One row per order, newest first.
const orders = async () => {
  const rows = await Order.find().sort({ createdAt: -1 }).populate('user', 'email').lean();
  return file(
    'orders',
    [
      ['Order number', (o) => o.orderNumber],
      ['Placed', (o) => shopDateTime(o.createdAt)],
      ['Status', (o) => o.status],
      ['Name', (o) => o.deliveryAddress.fullName],
      ['Phone', (o) => o.deliveryAddress.phone],
      ['Account email', (o) => o.user?.email],
      ['District', (o) => o.deliveryAddress.district],
      ['Area', (o) => o.deliveryAddress.area],
      ['Address', (o) => o.deliveryAddress.addressLine],
      ['Items', (o) => o.items
        .map((i) => `${i.quantity} x ${i.name}${i.variantTitle === 'Default' ? '' : ` (${i.variantTitle})`}`)
        .join('; ')],
      ['Quantity', (o) => o.items.reduce((sum, i) => sum + i.quantity, 0)],
      ['Subtotal', (o) => o.itemsPrice],
      ['Delivery fee', (o) => o.shippingPrice],
      ['Total', (o) => o.totalPrice],
      ['Payment method', (o) => o.paymentMethod],
      ['Payment status', (o) => o.paymentStatus],
      ['Courier', (o) => o.shipment?.courier],
      ['Tracking number', (o) => o.shipment?.trackingNumber],
    ],
    rows,
  );
};

// One row per VARIANT (that is what has a price and stock), hidden ones included.
const products = async () => {
  const list = await Product.find().sort({ name: 1 }).populate('category', 'name').lean();
  const rows = list.flatMap((product) => product.variants.map((variant) => ({ product, variant })));
  return file(
    'products',
    [
      ['Product', (r) => r.product.name],
      ['Category', (r) => r.product.category?.name],
      ['Brand', (r) => r.product.brand],
      ['Variant', (r) => (r.variant.values.length ? r.variant.values.join(' / ') : 'Default')],
      ['SKU', (r) => r.variant.sku],
      ['Price', (r) => r.variant.price],
      ['Discount price', (r) => r.variant.discountPrice],
      ['Stock', (r) => r.variant.stock],
      ['Product visible', (r) => yesNo(r.product.isActive)],
      ['Variant on sale', (r) => yesNo(r.variant.isActive)],
    ],
    rows,
  );
};

// Customers (not admins), newest first, with what they bought: cancelled / returned orders are not counted.
const customers = async () => {
  const [users, sales] = await Promise.all([
    User.find({ role: USER_ROLE.customer, isDeleted: false }).sort({ createdAt: -1 }).lean(),
    Order.aggregate([
      { $match: { status: { $nin: STOCK_RELEASING_STATUSES } } },
      { $group: { _id: '$user', orders: { $sum: 1 }, spent: { $sum: '$totalPrice' } } },
    ]),
  ]);
  const salesOf = new Map(sales.map((s) => [String(s._id), s]));
  // The profile phone, or else the one on the default saved address.
  const phone = (u) => u.phone || (u.addresses?.find((a) => a.isDefault) ?? u.addresses?.[0])?.phone;
  return file(
    'customers',
    [
      ['Name', (u) => u.name],
      ['Email', (u) => u.email],
      ['Phone', phone],
      ['Joined', (u) => shopDateTime(u.createdAt)],
      ['Orders', (u) => salesOf.get(String(u._id))?.orders ?? 0],
      ['Total spent', (u) => salesOf.get(String(u._id))?.spent ?? 0],
      ['Blocked', (u) => yesNo(u.isBlocked)],
    ],
    users,
  );
};

export const ExportServices = { orders, products, customers };
