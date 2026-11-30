// Cart module: lines point at variants; prices and stock are always read live.
import { beforeEach, describe, expect, it } from 'vitest';
import { Product } from '../src/modules/product/product.model.js';
import { Category } from '../src/modules/category/category.model.js';
import { Cart } from '../src/modules/cart/cart.model.js';
import { api, bearer, createProduct, signInCustomer } from './helpers.js';

const CART = '/api/v1/cart';

let token;
let product;
let small; // S / Black — 900, stock 5
let medium; // M / Black — 750 (on sale), stock 2
let large; // L / White — 1000, stock 0

beforeEach(async () => {
  ({ accessToken: token } = await signInCustomer());
  product = await createProduct();
  [small, medium, large] = product.variants;
});

const add = (variant, quantity, productId = product._id) =>
  api()
    .post(`${CART}/items`)
    .set(bearer(token))
    .send({ productId: productId.toString(), variantId: variant._id.toString(), quantity });
const getCart = async () => (await api().get(CART).set(bearer(token)).expect(200)).body.data;

// Change a variant the way the admin would (load -> change -> save, so the model recomputes prices).
const changeVariant = async (variant, changes) => {
  const doc = await Product.findById(product._id);
  doc.variants.id(variant._id).set(changes);
  await doc.save();
};

describe('GET /cart', () => {
  it('returns an empty cart without creating one', async () => {
    const cart = await getCart();
    expect(cart).toEqual({ items: [], summary: { itemCount: 0, totalQuantity: 0, subtotal: 0, hasIssues: false } });
    expect(await Cart.countDocuments()).toBe(0);
  });

  it('needs a logged-in user', async () => {
    await api().get(CART).expect(401);
  });
});

describe('POST /cart/items', () => {
  it('adds a variant with its live price and line total', async () => {
    const res = await add(medium, 2).expect(200);
    const [line] = res.body.data.items;

    expect(line.product).toMatchObject({ name: product.name, slug: product.slug });
    expect(line.variant).toMatchObject({ title: 'M / Black', values: ['M', 'Black'], price: 900, finalPrice: 750, stock: 2 });
    expect(line).toMatchObject({ quantity: 2, lineTotal: 1500, issue: null });
    expect(res.body.data.summary).toEqual({ itemCount: 1, totalQuantity: 2, subtotal: 1500, hasIssues: false });
  });

  it('increases the quantity when the same variant is added again', async () => {
    await add(small, 1).expect(200);
    const res = await add(small, 2).expect(200);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.items[0].quantity).toBe(3);
  });

  it('keeps two variants of the same product as two lines', async () => {
    await add(small, 1).expect(200);
    const res = await add(medium, 1).expect(200);
    expect(res.body.data.items.map((i) => i.variant.title)).toEqual(['S / Black', 'M / Black']);
    expect(res.body.data.summary.subtotal).toBe(900 + 750);
  });

  it('ignores a price sent by the client', async () => {
    const res = await api()
      .post(`${CART}/items`)
      .set(bearer(token))
      .send({ productId: product._id.toString(), variantId: small._id.toString(), quantity: 1, price: 1 })
      .expect(200);
    expect(res.body.data.items[0].lineTotal).toBe(900);
  });

  it('refuses more than the stock, naming the option', async () => {
    const res = await add(medium, 3).expect(400);
    expect(res.body.message).toBe(`Only 2 of ${product.name} (M / Black) left in stock`);
  });

  it('refuses an out-of-stock variant', async () => {
    const res = await add(large, 1).expect(400);
    expect(res.body.message).toBe(`${product.name} (L / White) is out of stock`);
  });

  it('counts what is already in the cart against the stock', async () => {
    await add(medium, 2).expect(200);
    await add(medium, 1).expect(400);
  });

  it('refuses more than 20 of one item', async () => {
    await changeVariant(small, { stock: 100 });
    await add(small, 20).expect(200);
    await add(small, 1).expect(400);
  });

  it('refuses a variant that belongs to a different product', async () => {
    const other = await createProduct();
    await add(other.variants[0], 1, product._id).expect(404);
  });

  it('refuses a deactivated variant, product or category', async () => {
    await changeVariant(small, { isActive: false });
    await add(small, 1).expect(404);

    await Product.updateOne({ _id: product._id }, { isActive: false });
    await add(medium, 1).expect(404);

    const other = await createProduct();
    await Category.updateOne({ _id: other.category }, { isActive: false });
    await add(other.variants[0], 1, other._id).expect(404);
  });

  it('works for a product without options (its Default variant)', async () => {
    const mug = await createProduct({ options: [], variants: [{ price: 350, stock: 10 }] });
    const res = await add(mug.variants[0], 2, mug._id).expect(200);
    expect(res.body.data.items[0].variant.title).toBe('Default');
    expect(res.body.data.summary.subtotal).toBe(700);
  });
});

describe('cart line picture', () => {
  it('shows the picture linked to the chosen colour, else the main one', async () => {
    const main = 'https://example.com/main.jpg';
    const white = 'https://example.com/white.jpg';
    const doc = await Product.findById(product._id);
    doc.set({ images: [main, white], optionImages: [{ option: 'Colour', value: 'White', image: white }] });
    await doc.save();
    await changeVariant(large, { stock: 1 });

    await add(small, 1).expect(200);
    await add(large, 1).expect(200);
    expect((await getCart()).items.map((i) => i.product.image)).toEqual([main, white]);
  });
});

describe('PATCH /cart/items/:variantId', () => {
  it('sets the quantity', async () => {
    await add(small, 1).expect(200);
    const res = await api().patch(`${CART}/items/${small._id}`).set(bearer(token)).send({ quantity: 4 }).expect(200);
    expect(res.body.data.items[0].quantity).toBe(4);
  });

  it('refuses more than the stock and items not in the cart', async () => {
    await add(small, 1).expect(200);
    await api().patch(`${CART}/items/${small._id}`).set(bearer(token)).send({ quantity: 6 }).expect(400);
    await api().patch(`${CART}/items/${medium._id}`).set(bearer(token)).send({ quantity: 1 }).expect(404);
  });
});

describe('the cart always shows live data and flags problems (never changes silently)', () => {
  it('shows the new price after the admin changes it', async () => {
    await add(small, 2).expect(200);
    await changeVariant(small, { discountPrice: 800 });

    const cart = await getCart();
    expect(cart.items[0]).toMatchObject({ lineTotal: 1600, issue: null });
  });

  it.each([
    ['unavailable', { isActive: false }],
    ['out_of_stock', { stock: 0 }],
    ['insufficient_stock', { stock: 1 }],
  ])('flags the line as %s and leaves it out of the subtotal', async (issue, changes) => {
    await add(small, 1).expect(200);
    await add(medium, 2).expect(200);
    await changeVariant(medium, changes);

    const cart = await getCart();
    expect(cart.items[1]).toMatchObject({ quantity: 2, issue }); // quantity NOT reduced
    expect(cart.summary).toEqual({ itemCount: 2, totalQuantity: 1, subtotal: 900, hasIssues: true });
  });

  it('keeps a deleted variant as an "unavailable" line that the customer can remove', async () => {
    await add(small, 1).expect(200);
    await add(medium, 1).expect(200);
    const doc = await Product.findById(product._id);
    doc.variants.id(medium._id).deleteOne();
    await doc.save();

    const cart = await getCart();
    expect(cart.items[1]).toMatchObject({ variant: null, variantId: medium._id.toString(), lineTotal: 0, issue: 'unavailable' });
    expect(cart.summary.hasIssues).toBe(true);

    const res = await api().delete(`${CART}/items/${medium._id}`).set(bearer(token)).expect(200);
    expect(res.body.data.items).toHaveLength(1);
    expect(res.body.data.summary.hasIssues).toBe(false);
  });

  it('flags every line when the whole product or its category is hidden', async () => {
    await add(small, 1).expect(200);
    await Category.updateOne({ _id: product.category }, { isActive: false });
    expect((await getCart()).items[0].issue).toBe('unavailable');
  });
});

describe('DELETE /cart/items/:variantId and DELETE /cart', () => {
  it('removes one line, 404 when it is not in the cart', async () => {
    await add(small, 1).expect(200);
    await api().delete(`${CART}/items/${medium._id}`).set(bearer(token)).expect(404);
    const res = await api().delete(`${CART}/items/${small._id}`).set(bearer(token)).expect(200);
    expect(res.body.data.items).toEqual([]);
  });

  it('clears the whole cart', async () => {
    await add(small, 1).expect(200);
    await add(medium, 1).expect(200);
    const res = await api().delete(CART).set(bearer(token)).expect(200);
    expect(res.body.data.items).toEqual([]);
  });
});

describe('each customer has their own cart', () => {
  it('does not show one customer’s items to another', async () => {
    await add(small, 1).expect(200);
    const other = await signInCustomer();
    const res = await api().get(CART).set(bearer(other.accessToken)).expect(200);
    expect(res.body.data.items).toEqual([]);
  });
});
