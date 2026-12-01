// SERVICE = business logic + database work. Knows nothing about req/res.
import { status as httpStatus } from 'http-status';
import AppError from '../../errors/AppError.js';
import slugify from '../../utils/slugify.js';
import escapeRegex from '../../utils/escapeRegex.js';
import { Category } from '../category/category.model.js';
import { CategoryServices } from '../category/category.service.js';
import { categoryBranchPopulate, isPopulatedBranchActive } from '../category/category.utils.js';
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

const findProductOr404 = async (id) => {
  const product = await Product.findById(id);
  if (!product) throw new AppError(httpStatus.NOT_FOUND, 'Product not found');
  return product;
};

const findVariantOr404 = (product, variantId) => {
  const variant = product.variants.id(variantId); // Mongoose helper: finds a sub-document by _id
  if (!variant) throw new AppError(httpStatus.NOT_FOUND, 'Variant not found');
  return variant;
};

const hasOrders = (product) => product.variants.some((v) => v.hasBeenOrdered);

// What customers see: only active variants, and no internal flags.
const toPublicProduct = (product) => {
  const data = product.toJSON();
  data.variants = data.variants.filter((v) => v.isActive).map(({ hasBeenOrdered, ...variant }) => variant);
  return data;
};

// Returns the ids of the categories a list request may show:
//  - no ?category  -> every category (public: only those whose whole branch is active)
//  - ?category=shoes -> "shoes" + all its sub-categories, so browsing "Shoes" also shows
//    products in "Shoes > Running". A hidden category hides its whole branch.
const getCategoryIds = async (categorySlug, { onlyActive }) => {
  const tree = await CategoryServices.loadCategoryIndex();
  const visible = (c) => !onlyActive || tree.isBranchActive(c);

  if (!categorySlug) return tree.all().filter(visible).map((c) => c._id);

  const root = tree.all().find((c) => c.slug === categorySlug);
  if (!root || !visible(root)) return []; // unknown/hidden category -> no products
  return tree.descendantsOf(root).filter(visible).map((c) => c._id);
};

// Shared by the public list and the admin list. `admin: true` also shows inactive products/categories.
const queryProducts = async (query, { admin = false } = {}) => {
  const page = Number(query.page) || 1;
  const limit = Number(query.limit) || 12;
  const skip = (page - 1) * limit;

  const filter = {};
  if (!admin) {
    filter.isActive = true;
    filter.minPrice = { $ne: null }; // at least one active variant = something to buy
  }

  filter.category = { $in: await getCategoryIds(query.category, { onlyActive: !admin }) };

  if (query.search) {
    // Regex (not a $text index) so partial words match while typing: "iph" finds "iPhone".
    const search = escapeRegex(query.search);
    filter.$or = [
      { name: { $regex: search, $options: 'i' } },
      { brand: { $regex: search, $options: 'i' } },
      { tags: { $regex: search, $options: 'i' } },
      { 'variants.sku': { $regex: search, $options: 'i' } }, // admins search by SKU
    ];
  }

  if (query.brand) {
    // Exact brand match, case-insensitive: ?brand=nike,Adidas
    const brands = query.brand.split(',').map((b) => b.trim()).filter(Boolean);
    filter.brand = { $in: brands.map((b) => new RegExp(`^${escapeRegex(b)}$`, 'i')) };
  }

  // Price filters use minPrice = the cheapest variant the customer can buy ("from ৳850").
  if (query.minPrice !== undefined || query.maxPrice !== undefined) {
    filter.minPrice = { ...filter.minPrice };
    if (query.minPrice !== undefined) filter.minPrice.$gte = Number(query.minPrice);
    if (query.maxPrice !== undefined) filter.minPrice.$lte = Number(query.maxPrice);
  }

  // In stock = at least one ACTIVE variant with stock left. $elemMatch makes both
  // conditions apply to the SAME variant (not "some variant is active, some other has stock").
  if (query.inStock === 'true') filter.variants = { $elemMatch: { isActive: true, stock: { $gt: 0 } } };
  if (query.featured === 'true') filter.isFeatured = true;

  const sort = PRODUCT_SORT_OPTIONS[query.sort] || PRODUCT_SORT_OPTIONS.newest;

  const [products, total] = await Promise.all([
    Product.find(filter).populate('category', CATEGORY_FIELDS).sort(sort).skip(skip).limit(limit),
    Product.countDocuments(filter),
  ]);

  return {
    meta: { page, limit, total, totalPages: Math.ceil(total / limit) },
    data: admin ? products : products.map(toPublicProduct),
  };
};

const getProducts = (query) => queryProducts(query);
const getAllProductsForAdmin = (query) => queryProducts(query, { admin: true });

const getProductBySlug = async (slug) => {
  const product = await Product.findOne({ slug, isActive: true, minPrice: { $ne: null } }).populate(
    categoryBranchPopulate(),
  );
  // Hide products whose category (or a category above it) was deactivated too.
  if (!product || !isPopulatedBranchActive(product.category)) {
    throw new AppError(httpStatus.NOT_FOUND, 'Product not found');
  }
  const data = toPublicProduct(product);
  data.category = { _id: product.category._id, name: product.category.name, slug: product.category.slug };
  return data;
};

// Admin edit screen: everything, including inactive variants and the hasBeenOrdered flags.
const getProductByIdForAdmin = async (id) => {
  const product = await findProductOr404(id);
  return product.populate('category', CATEGORY_FIELDS);
};

const createProduct = async (payload) => {
  await assertCategoryExists(payload.category);
  const slug = await generateUniqueSlug(payload.name);
  // The model checks options/variants; a SKU used by another product -> unique index -> 409.
  const product = await Product.create({ ...payload, slug });
  return product.populate('category', CATEGORY_FIELDS);
};

// All updates load the document, change it, then save(), so the model's pre('validate')
// hook re-checks every variant rule and recomputes finalPrice / minPrice / maxPrice.
const saveAndReturn = async (product) => {
  await product.save();
  return product.populate('category', CATEGORY_FIELDS);
};

// Product-level fields only (name, description, category...).
const updateProduct = async (id, payload) => {
  const product = await findProductOr404(id);

  if (payload.category) await assertCategoryExists(payload.category);
  if (payload.name && payload.name !== product.name) {
    product.slug = await generateUniqueSlug(payload.name, product._id);
  }

  product.set(payload);
  return saveAndReturn(product);
};

// Two kinds of change:
//  1. Same option NAMES, different values (add "XL", remove an unused "XS"): always allowed.
//     Removing a value that a variant still uses fails in the model ("not one of the Size values").
//  2. Different option names (add "Colour", rename "Size"): every variant must be rebuilt,
//     so the new `variants` must be sent — and only while nothing has been ordered.
const replaceOptions = async (id, { options, variants }) => {
  const product = await findProductOr404(id);
  const namesOf = (list) => list.map((o) => o.name.toLowerCase()).join('\u0000');
  const restructuring = namesOf(product.options) !== namesOf(options);

  if (!restructuring) {
    if (variants) {
      throw new AppError(
        httpStatus.BAD_REQUEST,
        'Variants can only be replaced when the option names change. Use the variant endpoints instead',
      );
    }
    product.options = options;
    return saveAndReturn(product);
  }

  if (hasOrders(product)) {
    throw new AppError(
      httpStatus.CONFLICT,
      'This product has been ordered, so its options can no longer be restructured. You can still add new values',
    );
  }
  if (!variants) {
    throw new AppError(httpStatus.BAD_REQUEST, 'Changing the option names means rebuilding the variants: send the new variants too');
  }
  product.options = options;
  product.variants = variants;
  return saveAndReturn(product);
};

const addVariant = async (id, payload) => {
  const product = await findProductOr404(id);
  product.variants.push(payload);
  return saveAndReturn(product);
};

const updateVariant = async (id, variantId, payload) => {
  const product = await findProductOr404(id);
  const variant = findVariantOr404(product, variantId);

  // Orders point at this variant as "M / Black"; it must stay "M / Black".
  const valuesChanged = payload.values && payload.values.join('\u0000') !== variant.values.join('\u0000');
  if (valuesChanged && variant.hasBeenOrdered) {
    throw new AppError(httpStatus.CONFLICT, 'This variant has been ordered, so its option values cannot change. Add a new variant instead');
  }

  // `expectedStock` = the stock the admin saw while typing the new number. Checkout changes stock while the
  // edit page is open; writing blindly would silently undo that sale.
  const { expectedStock, ...changes } = payload;
  const guarded = changes.stock !== undefined && expectedStock !== undefined;
  const stockMoved = (stock) =>
    new AppError(httpStatus.CONFLICT, `Stock of ${variant.title} changed${stock === undefined ? '' : ` to ${stock}`} while you were editing. Check the number and save again`);
  if (guarded && variant.stock !== expectedStock) throw stockMoved(variant.stock);

  variant.set(changes);
  // Also a condition on the write itself, for a sale that lands between the read above and this save.
  if (guarded) product.$where = { variants: { $elemMatch: { _id: variant._id, stock: expectedStock } } };
  try {
    return await saveAndReturn(product);
  } catch (error) {
    // Mongoose calls "the condition didn't match" a VersionError (a DocumentNotFoundError for other fields).
    if (guarded && ['VersionError', 'DocumentNotFoundError'].includes(error.name)) throw stockMoved();
    throw error;
  }
};

const deleteVariant = async (id, variantId) => {
  const product = await findProductOr404(id);
  const variant = findVariantOr404(product, variantId);

  if (variant.hasBeenOrdered) {
    throw new AppError(httpStatus.CONFLICT, 'This variant has been ordered, so it cannot be deleted. Deactivate it instead');
  }
  if (product.variants.length === 1) {
    throw new AppError(httpStatus.BAD_REQUEST, 'A product needs at least one variant. Delete or deactivate the product instead');
  }

  variant.deleteOne(); // removes it from the array; saved below
  return saveAndReturn(product);
};

// Show or hide many products at once. isActive changes no prices or variant rules, so one
// database update is enough (no need to load and save() each product).
const bulkSetVisibility = async (ids, isActive) => {
  const result = await Product.updateMany({ _id: { $in: ids } }, { isActive });
  return { matched: result.matchedCount, isActive };
};

// Hard delete — only for products nobody has ordered (orders keep pointing at their product).
// To hide an ordered product, the admin can PATCH { isActive: false } instead.
// We also remove the product from everyone's cart so carts don't point at nothing.
const deleteProduct = async (id) => {
  const product = await findProductOr404(id);
  if (hasOrders(product)) {
    throw new AppError(httpStatus.CONFLICT, 'This product has been ordered, so it cannot be deleted. Deactivate it instead');
  }
  await product.deleteOne();
  await Cart.updateMany({ 'items.product': id }, { $pull: { items: { product: id } } });
  return null;
};

export const ProductServices = {
  getProducts,
  getAllProductsForAdmin,
  getProductBySlug,
  getProductByIdForAdmin,
  createProduct,
  updateProduct,
  bulkSetVisibility,
  replaceOptions,
  addVariant,
  updateVariant,
  deleteVariant,
  deleteProduct,
};
