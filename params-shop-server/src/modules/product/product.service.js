// SERVICE = business logic + database work. Knows nothing about req/res.
import { status as httpStatus } from 'http-status';
import AppError from '../../errors/AppError.js';
import slugify from '../../utils/slugify.js';
import escapeRegex from '../../utils/escapeRegex.js';
import { Category } from '../category/category.model.js';
import { Cart } from '../cart/cart.model.js';
import { Product } from './product.model.js';
import { PRODUCT_SORT_OPTIONS, RESERVED_PRODUCT_SLUGS } from './product.constant.js';

const CATEGORY_FIELDS = 'name slug';

// Unlike categories, two products CAN share a name ("Classic T-Shirt" from two brands),
// so instead of rejecting duplicates we make the slug unique: classic-t-shirt, classic-t-shirt-2, ...
const generateUniqueSlug = async (name, excludeId = null) => {
  const base = slugify(name);
  if (!base) throw new AppError(httpStatus.BAD_REQUEST, 'Name must contain letters or numbers');

  // One query finds "base" and every "base-<number>" already in use.
  // (base only contains a-z, 0-9 and "-", so it's safe inside a regex.)
  const filter = { slug: { $regex: `^${base}(-\\d+)?$` } };
  if (excludeId) filter._id = { $ne: excludeId }; // when renaming, ignore the product itself
  const existing = await Product.find(filter).select('slug').lean();

  const taken = new Set([...existing.map((p) => p.slug), ...RESERVED_PRODUCT_SLUGS]);
  if (!taken.has(base)) return base;
  let n = 2;
  while (taken.has(`${base}-${n}`)) n++;
  return `${base}-${n}`;
};

const assertCategoryExists = async (categoryId) => {
  const exists = await Category.exists({ _id: categoryId });
  if (!exists) throw new AppError(httpStatus.NOT_FOUND, 'Category not found');
};

// Returns the ids of the categories a list request may show:
//  - no ?category  -> every (active) category
//  - ?category=shoes -> "shoes" + all its sub-categories (any depth), so browsing
//    "Shoes" also shows products in "Shoes > Running".
// Categories are a small collection, so loading them all and walking the tree in JS is fine.
const getCategoryIds = async (categorySlug, { onlyActive }) => {
  const categories = await Category.find(onlyActive ? { isActive: true } : {})
    .select('_id slug parent')
    .lean();
  if (!categorySlug) return categories.map((c) => c._id);

  const root = categories.find((c) => c.slug === categorySlug);
  if (!root) return []; // unknown/inactive category -> no products

  const ids = [root._id];
  for (let i = 0; i < ids.length; i++) {
    // ids grows while we loop: each child we find gets its own children checked later.
    const parentId = ids[i].toString();
    categories.filter((c) => c.parent?.toString() === parentId).forEach((c) => ids.push(c._id));
  }
  return ids;
};

// Shared by the public list and the admin list. `admin: true` also shows inactive products/categories.
const queryProducts = async (query, { admin = false } = {}) => {
  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 12;
  const skip = (page - 1) * limit;

  const filter = {};
  if (!admin) filter.isActive = true;

  filter.category = { $in: await getCategoryIds(query.category, { onlyActive: !admin }) };

  if (query.search) {
    // Regex (not a $text index) so partial words match while typing: "iph" finds "iPhone".
    const search = escapeRegex(query.search);
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { brand: { $regex: search, $options: 'i' } },
      { tags: { $regex: search, $options: 'i' } },
    ];
  }

  if (query.brand) {
    // Exact brand match, case-insensitive: ?brand=nike,Adidas
    const brands = query.brand.split(',').map((b) => b.trim()).filter(Boolean);
    filter.brand = { $in: brands.map((b) => new RegExp(`^${escapeRegex(b)}$`, 'i')) };
  }

  // Price filters use finalPrice = what the customer actually pays.
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    filter.finalPrice = {};
    if (query.minPrice !== undefined) filter.finalPrice.$gte = Number(query.minPrice);
    if (query.maxPrice !== undefined) filter.finalPrice.$lte = Number(query.maxPrice);
  }

  if (query.inStock === 'true') filter.stock = { $gt: 0 };
  if (query.featured === 'true') filter.isFeatured = true;

  const sort = PRODUCT_SORT_OPTIONS[query.sort] || PRODUCT_SORT_OPTIONS.newest;

  const [products, total] = await Promise.all([
    Product.find(filter).populate('category', CATEGORY_FIELDS).sort(sort).skip(skip).limit(limit),
    Product.countDocuments(filter),
  ]);

  return {
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    data: products,
  };
};

const getProducts = (query) => queryProducts(query);
const getAllProductsForAdmin = (query) => queryProducts(query, { admin: true });

const getProductBySlug = async (slug) => {
  const product = await Product.findOne({ slug, isActive: true }).populate('category', `${CATEGORY_FIELDS} isActive`);
  // Hide products whose category was deactivated too.
  if (!product || !product.category?.isActive) throw new AppError(httpStatus.NOT_FOUND, 'Product not found');
  return product;
};

const createProduct = async (payload) => {
  await assertCategoryExists(payload.category);
  const slug = await generateUniqueSlug(payload.name);
  // Duplicate sku -> unique index -> 409 from the error handler.
  return Product.create({ ...payload, slug });
};

// We load the document and call save() (instead of findByIdAndUpdate) so the
// pre('validate') hook runs: it recomputes finalPrice and checks discount <= price
// using the MERGED values (e.g. only discountPrice sent, price taken from the DB).
const updateProduct = async (id, payload) => {
  const product = await Product.findById(id);
  if (!product) throw new AppError(httpStatus.NOT_FOUND, 'Product not found');

  if (payload.category) await assertCategoryExists(payload.category);
  if (payload.name && payload.name !== product.name) {
    product.slug = await generateUniqueSlug(payload.name, product._id);
  }

  product.set(payload);
  await product.save();
  return product.populate('category', CATEGORY_FIELDS);
};

// Hard delete. Old orders are safe: they store a snapshot (name, price, image) of each item.
// We also remove the product from everyone's cart so carts don't point at nothing.
// To just hide a product, the admin can PATCH { isActive: false } instead.
const deleteProduct = async (id) => {
  const product = await Product.findByIdAndDelete(id);
  if (!product) throw new AppError(httpStatus.NOT_FOUND, 'Product not found');
  await Cart.updateMany({ 'items.product': id }, { $pull: { items: { product: id } } });
  return null;
};

export const ProductServices = {
  getProducts,
  getAllProductsForAdmin,
  getProductBySlug,
  createProduct,
  updateProduct,
  deleteProduct,
};
