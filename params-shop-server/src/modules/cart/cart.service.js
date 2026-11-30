// SERVICE = business logic + database work. Knows nothing about req/res.
import { status as httpStatus } from 'http-status';
import AppError from '../../errors/AppError.js';
import { Product } from '../product/product.model.js';
import { categoryBranchPopulate, isPopulatedBranchActive } from '../category/category.utils.js';
import { Cart } from './cart.model.js';
import { CART_ISSUE, CART_PRODUCT_FIELDS, MAX_QUANTITY_PER_ITEM } from './cart.constant.js';
import { variantImage } from '../product/product.utils.js';

// The cart document only stores { product, variant, quantity }. Everything else (name, price,
// stock) is looked up fresh every time, so the customer always sees TODAY's price and stock.
const populateProducts = (cart) =>
  cart.populate({
    path: 'items.product',
    select: CART_PRODUCT_FIELDS,
    populate: categoryBranchPopulate('isActive parent'),
  });

// Hidden product, or its category (or a category above it) is hidden -> can't be bought.
const isProductAvailable = (product) => product.isActive && isPopulatedBranchActive(product.category);

// Why this line can't be bought right now (null = it can).
const findIssue = (product, variant, quantity) => {
  if (!isProductAvailable(product) || !variant || !variant.isActive) return CART_ISSUE.unavailable;
  if (variant.stock === 0) return CART_ISSUE.outOfStock;
  if (quantity > variant.stock) return CART_ISSUE.insufficientStock;
  return null;
};

// Turns the raw cart into what the frontend needs: one line per variant with its price,
// line total and any problem, plus a summary. Every cart endpoint returns this same shape,
// so the frontend can simply replace its cart state with the response.
// Money is whole taka, so plain integer maths is exact (no rounding needed).
const buildCartView = (cart) => {
  const items = [];
  let subtotal = 0;
  let totalQuantity = 0;

  for (const { product, variant: variantId, quantity } of cart?.items ?? []) {
    if (!product) continue; // product was deleted -> nothing left to show (deleteProduct also cleans carts)

    // A deleted variant stays in the cart as "unavailable" (variant: null) so the customer
    // sees what happened and removes it. We never change a cart silently.
    const variant = product.variants.id(variantId);
    const issue = findIssue(product, variant, quantity);
    const lineTotal = variant ? variant.finalPrice * quantity : 0;

    // Only lines without problems count towards what the customer will pay.
    if (!issue) {
      subtotal += lineTotal;
      totalQuantity += quantity;
    }

    items.push({
      product: {
        _id: product._id,
        name: product.name,
        slug: product.slug,
        image: variantImage(product, variant), // e.g. the black photo for the black shirt
      },
      variant: variant
        ? {
            _id: variant._id,
            title: variant.title, // "M / Black" or "Default"
            values: variant.values,
            sku: variant.sku,
            price: variant.price,
            discountPrice: variant.discountPrice,
            finalPrice: variant.finalPrice,
            stock: variant.stock,
          }
        : null,
      variantId, // always present, so the frontend can remove a line even when variant is null
      quantity,
      lineTotal,
      issue, // null | 'unavailable' | 'out_of_stock' | 'insufficient_stock'
    });
  }

  return {
    items,
    summary: {
      itemCount: items.length, // number of lines (different variants)
      totalQuantity, // sum of quantities (only lines without issues)
      subtotal, // whole taka, before shipping (only lines without issues)
      hasIssues: items.some((i) => i.issue),
    },
  };
};

// Checks this variant can be bought in this quantity. Friendly messages for the add/update buttons.
const assertCanBuy = async (productId, variantId, quantity) => {
  const product = await Product.findById(productId).select(CART_PRODUCT_FIELDS).populate(categoryBranchPopulate('isActive parent'));
  if (!product || !isProductAvailable(product)) throw new AppError(httpStatus.NOT_FOUND, 'Product not found');

  const variant = product.variants.id(variantId);
  if (!variant || !variant.isActive) throw new AppError(httpStatus.NOT_FOUND, 'This option is not available');

  const label = variant.values.length ? `${product.name} (${variant.title})` : product.name;
  if (variant.stock === 0) throw new AppError(httpStatus.BAD_REQUEST, `${label} is out of stock`);
  if (quantity > variant.stock) {
    throw new AppError(httpStatus.BAD_REQUEST, `Only ${variant.stock} of ${label} left in stock`);
  }
};

const findItem = (cart, variantId) => cart?.items.find((i) => i.variant.toString() === variantId);

const getCart = async (userId) => {
  const cart = await Cart.findOne({ user: userId });
  if (!cart) return buildCartView(null); // no cart yet -> empty cart, nothing created
  return buildCartView(await populateProducts(cart));
};

// Adding a variant that's already in the cart INCREASES its quantity.
const addItem = async (userId, { productId, variantId, quantity }) => {
  // The cart is created the first time something is added to it.
  const cart = (await Cart.findOne({ user: userId })) ?? new Cart({ user: userId, items: [] });
  const existing = findItem(cart, variantId);
  const newQuantity = (existing?.quantity ?? 0) + quantity;

  if (newQuantity > MAX_QUANTITY_PER_ITEM) {
    throw new AppError(httpStatus.BAD_REQUEST, `You can buy at most ${MAX_QUANTITY_PER_ITEM} of one item`);
  }
  // Checks the variant really belongs to this product, so a cart line can never be a mismatch.
  await assertCanBuy(productId, variantId, newQuantity);

  if (existing) existing.quantity = newQuantity;
  else cart.items.push({ product: productId, variant: variantId, quantity });

  await cart.save();
  return buildCartView(await populateProducts(cart));
};

// Sets the quantity (not adds to it). Used by the +/- buttons on the cart page.
const updateItemQuantity = async (userId, variantId, quantity) => {
  const cart = await Cart.findOne({ user: userId });
  const item = findItem(cart, variantId);
  if (!item) throw new AppError(httpStatus.NOT_FOUND, 'This item is not in your cart');

  await assertCanBuy(item.product, variantId, quantity);
  item.quantity = quantity;
  await cart.save();
  return buildCartView(await populateProducts(cart));
};

// Works even when the variant no longer exists — that's how customers clear "unavailable" lines.
const removeItem = async (userId, variantId) => {
  const cart = await Cart.findOne({ user: userId });
  if (!findItem(cart, variantId)) throw new AppError(httpStatus.NOT_FOUND, 'This item is not in your cart');

  cart.items = cart.items.filter((i) => i.variant.toString() !== variantId);
  await cart.save();
  return buildCartView(await populateProducts(cart));
};

// Also used by the Order module after an order is placed.
const clearCart = async (userId) => {
  await Cart.updateOne({ user: userId }, { $set: { items: [] } });
  return buildCartView(null);
};

// Only one checkout per cart at a time. Atomic: of two requests arriving together, one gets the lock.
// Returns false if another checkout holds it. (No cart yet -> true; the order will say the cart is empty.)
const CHECKOUT_LOCK_MS = 60_000;
const lockForCheckout = async (userId) => {
  const now = new Date();
  const locked = await Cart.findOneAndUpdate(
    { user: userId, $or: [{ checkoutLockedUntil: null }, { checkoutLockedUntil: { $lte: now } }] },
    { $set: { checkoutLockedUntil: new Date(now.getTime() + CHECKOUT_LOCK_MS) } },
  );
  return Boolean(locked) || !(await Cart.exists({ user: userId }));
};

const unlockCheckout = (userId) => Cart.updateOne({ user: userId }, { $set: { checkoutLockedUntil: null } });

export const CartServices = {
  getCart,
  addItem,
  updateItemQuantity,
  removeItem,
  clearCart,
  buildCartView,
  lockForCheckout,
  unlockCheckout,
};
