// SERVICE = business logic + database work. Knows nothing about req/res.
import { status as httpStatus } from 'http-status';
import AppError from '../../errors/AppError.js';
import { Product } from '../product/product.model.js';
import { Cart } from './cart.model.js';
import { CART_PRODUCT_FIELDS, MAX_QUANTITY_PER_ITEM } from './cart.constant.js';

// The cart document only stores { product, quantity }. Everything else (name, price, stock)
// is looked up fresh every time, so the customer always sees TODAY's price and stock.
const populateProducts = (cart) =>
  cart.populate({
    path: 'items.product',
    select: CART_PRODUCT_FIELDS,
    populate: { path: 'category', select: 'isActive' },
  });

// JS numbers are floating point: 19.99 * 3 = 59.97000000000001. Round money to cents.
const roundMoney = (n) => Math.round(n * 100) / 100;

const isPurchasable = (product) => product.isActive && product.category?.isActive !== false;

// Turns the raw cart into what the frontend needs: one line per item with its price,
// line total and any problem, plus a summary. Every cart endpoint returns this same shape,
// so the frontend can simply replace its cart state with the response.
const buildCartView = (cart) => {
  const items = [];
  let subtotal = 0;
  let totalQuantity = 0;

  for (const { product, quantity } of cart?.items ?? []) {
    if (!product) continue; // product was deleted -> just skip it

    let issue = null;
    if (!isPurchasable(product)) issue = 'unavailable';
    else if (product.stock === 0) issue = 'out_of_stock';
    else if (quantity > product.stock) issue = 'insufficient_stock';

    const lineTotal = roundMoney(product.finalPrice * quantity);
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
        image: product.images[0] ?? null,
        price: product.price,
        finalPrice: product.finalPrice,
        stock: product.stock,
      },
      quantity,
      lineTotal,
      issue, // null | 'unavailable' | 'out_of_stock' | 'insufficient_stock'
    });
  }

  return {
    items,
    summary: {
      itemCount: items.length, // number of different products
      totalQuantity, // sum of quantities (only items without issues)
      subtotal: roundMoney(subtotal), // in the store currency, before shipping
      hasIssues: items.some((i) => i.issue),
    },
  };
};

// Checks the product can be bought in this quantity. Returns the product.
const assertCanBuy = async (productId, quantity) => {
  const product = await Product.findById(productId).populate('category', 'isActive');
  if (!product || !isPurchasable(product)) throw new AppError(httpStatus.NOT_FOUND, 'Product not found');
  if (product.stock === 0) throw new AppError(httpStatus.BAD_REQUEST, `${product.name} is out of stock`);
  if (quantity > product.stock) {
    throw new AppError(httpStatus.BAD_REQUEST, `Only ${product.stock} of ${product.name} left in stock`);
  }
  return product;
};

const findItem = (cart, productId) => cart?.items.find((i) => i.product.toString() === productId);

const getCart = async (userId) => {
  const cart = await Cart.findOne({ user: userId });
  if (!cart) return buildCartView(null); // no cart yet -> empty cart, nothing created
  return buildCartView(await populateProducts(cart));
};

// Adding a product that's already in the cart INCREASES its quantity.
const addItem = async (userId, { productId, quantity }) => {
  // The cart is created the first time something is added to it.
  const cart = (await Cart.findOne({ user: userId })) ?? new Cart({ user: userId, items: [] });
  const existing = findItem(cart, productId);
  const newQuantity = (existing?.quantity ?? 0) + quantity;

  if (newQuantity > MAX_QUANTITY_PER_ITEM) {
    throw new AppError(httpStatus.BAD_REQUEST, `You can buy at most ${MAX_QUANTITY_PER_ITEM} of one product`);
  }
  await assertCanBuy(productId, newQuantity);

  if (existing) existing.quantity = newQuantity;
  else cart.items.push({ product: productId, quantity });

  await cart.save();
  return buildCartView(await populateProducts(cart));
};

// Sets the quantity (not adds to it). Used by the +/- buttons on the cart page.
const updateItemQuantity = async (userId, productId, quantity) => {
  const cart = await Cart.findOne({ user: userId });
  const item = findItem(cart, productId);
  if (!item) throw new AppError(httpStatus.NOT_FOUND, 'Product is not in your cart');

  await assertCanBuy(productId, quantity);
  item.quantity = quantity;
  await cart.save();
  return buildCartView(await populateProducts(cart));
};

const removeItem = async (userId, productId) => {
  const cart = await Cart.findOne({ user: userId });
  if (!findItem(cart, productId)) throw new AppError(httpStatus.NOT_FOUND, 'Product is not in your cart');

  cart.items = cart.items.filter((i) => i.product.toString() !== productId);
  await cart.save();
  return buildCartView(await populateProducts(cart));
};

// Also used later by the Order module after an order is placed.
const clearCart = async (userId) => {
  await Cart.updateOne({ user: userId }, { $set: { items: [] } });
  return buildCartView(null);
};

export const CartServices = { getCart, addItem, updateItemQuantity, removeItem, clearCart, buildCartView };
