// Product module: products with options and variants.
import { beforeEach, describe, expect, it } from 'vitest';
import { Product } from '../src/modules/product/product.model.js';
import { Cart } from '../src/modules/cart/cart.model.js';
import { api, bearer, createAdmin, createCategory, signInCustomer } from './helpers.js';

const PRODUCTS = '/api/v1/products';

let adminToken;
let category;

beforeEach(async () => {
  ({ accessToken: adminToken } = await createAdmin());
  category = await createCategory({ name: 'T-Shirts' });
});

// --- Small builders so each test only spells out what it cares about ---
const simpleProduct = (overrides = {}) => ({
  name: 'Ceramic Mug',
  description: 'A plain white ceramic mug.',
  category: category._id.toString(),
  options: [],
  variants: [{ price: 350, stock: 10 }],
  ...overrides,
});

const tshirt = (overrides = {}) => ({
  name: 'Classic Tee',
  description: 'Soft cotton t-shirt for everyday wear.',
  category: category._id.toString(),
  options: [
    { name: 'Size', values: ['S', 'M', 'L'] },
    { name: 'Colour', values: ['Black', 'White'] },
  ],
  variants: [
    { values: ['S', 'Black'], sku: 'tee-s-blk', price: 900, stock: 5 },
    { values: ['M', 'Black'], sku: 'tee-m-blk', price: 900, discountPrice: 750, stock: 0 },
    { values: ['L', 'White'], sku: 'tee-l-wht', price: 1000, stock: 3 },
  ],
  ...overrides,
});

const create = (body) => api().post(PRODUCTS).set(bearer(adminToken)).send(body);
const createOk = async (body) => (await create(body).expect(201)).body.data;
const asAdmin = (method, path) => api()[method](`${PRODUCTS}${path}`).set(bearer(adminToken));

// Pretend checkout happened (the Order rework will set this for real).
const markOrdered = (productId, variantId) =>
  Product.updateOne({ _id: productId, 'variants._id': variantId }, { $set: { 'variants.$.hasBeenOrdered': true } });

const errorPaths = (res) => res.body.errorSources.map((e) => e.path);

describe('POST /products — create', () => {
  it('creates a product without options as one "Default" variant', async () => {
    const product = await createOk(simpleProduct());

    expect(product.slug).toBe('ceramic-mug');
    expect(product.options).toEqual([]);
    expect(product.variants).toHaveLength(1);
    expect(product.variants[0]).toMatchObject({ values: [], title: 'Default', price: 350, finalPrice: 350, stock: 10 });
    expect(product).toMatchObject({ minPrice: 350, maxPrice: 350 });
  });

  it('creates a product with options and variants, computing prices', async () => {
    const product = await createOk(tshirt());

    expect(product.variants.map((v) => v.title)).toEqual(['S / Black', 'M / Black', 'L / White']);
    expect(product.variants[1].finalPrice).toBe(750); // the discount
    expect(product.variants[0].sku).toBe('TEE-S-BLK'); // stored uppercase
    expect(product).toMatchObject({ minPrice: 750, maxPrice: 1000 });
  });

  it('ignores server-controlled fields sent by the client', async () => {
    const product = await createOk(
      simpleProduct({
        slug: 'my-slug',
        minPrice: 1,
        ratings: { average: 5, count: 999 },
        variants: [{ price: 350, stock: 1, hasBeenOrdered: true, finalPrice: 1 }],
      }),
    );

    expect(product.slug).toBe('ceramic-mug');
    expect(product.minPrice).toBe(350);
    expect(product.ratings).toEqual({ average: 0, count: 0 });
    expect(product.variants[0]).toMatchObject({ hasBeenOrdered: false, finalPrice: 350 });
  });

  it('is admin only', async () => {
    const { accessToken } = await signInCustomer();
    await api().post(PRODUCTS).set(bearer(accessToken)).send(simpleProduct()).expect(403);
  });

  it.each([
    ['a value that is not one of the option values', { variants: [{ values: ['XL', 'Black'], price: 900, stock: 1 }] }, 'variants.0.values'],
    ['a variant missing a value', { variants: [{ values: ['S'], price: 900, stock: 1 }] }, 'variants.0.values'],
    [
      'the same combination twice',
      { variants: [{ values: ['S', 'Black'], price: 900, stock: 1 }, { values: ['S', 'Black'], price: 950, stock: 1 }] },
      'variants',
    ],
    [
      'the same SKU twice in one product',
      { variants: [{ values: ['S', 'Black'], sku: 'A1', price: 1, stock: 1 }, { values: ['M', 'Black'], sku: 'a1', price: 1, stock: 1 }] },
      'variants',
    ],
    ['two options with the same name', { options: [{ name: 'Size', values: ['S'] }, { name: 'size', values: ['M'] }], variants: [{ values: ['S', 'M'], price: 1, stock: 1 }] }, 'options'],
    ['the same value twice in an option', { options: [{ name: 'Size', values: ['S', 's'] }], variants: [{ values: ['S'], price: 1, stock: 1 }] }, 'options.0.values'],
    ['no variants', { variants: [] }, 'variants'],
    ['a discount above the price', { variants: [{ values: ['S', 'Black'], price: 900, discountPrice: 950, stock: 1 }] }, 'variants.0.discountPrice'],
    ['a fractional price', { variants: [{ values: ['S', 'Black'], price: 899.5, stock: 1 }] }, 'variants.0.price'],
    ['negative stock', { variants: [{ values: ['S', 'Black'], price: 900, stock: -1 }] }, 'variants.0.stock'],
    [
      'more than 3 options',
      { options: ['A', 'B', 'C', 'D'].map((name) => ({ name, values: ['x'] })), variants: [{ values: ['x', 'x', 'x', 'x'], price: 1, stock: 1 }] },
      'options',
    ],
  ])('rejects %s', async (_label, overrides, path) => {
    const res = await create(tshirt(overrides)).expect(400);
    expect(errorPaths(res)).toContain(path);
  });

  it('rejects values on the variant of a product without options', async () => {
    const res = await create(simpleProduct({ variants: [{ values: ['Big'], price: 1, stock: 1 }] })).expect(400);
    expect(errorPaths(res)).toContain('variants.0.values');
  });

  it('rejects a SKU already used by another product (any letter case)', async () => {
    await Product.init(); // make sure the unique index exists before testing it
    await createOk(tshirt());
    const res = await create(simpleProduct({ variants: [{ sku: 'TEE-S-blk', price: 1, stock: 1 }] })).expect(409);
    expect(errorPaths(res)).toContain('variants.sku');
  });

  it('lets many products have no SKU at all', async () => {
    await Product.init();
    await createOk(simpleProduct());
    await createOk(simpleProduct({ name: 'Steel Mug' }));
  });
});

describe('public product views', () => {
  it('shows customers only active variants, without internal flags', async () => {
    const product = await createOk(tshirt());
    await asAdmin('patch', `/${product._id}/variants/${product.variants[2]._id}`).send({ isActive: false }).expect(200);

    const { data } = (await api().get(`${PRODUCTS}/${product.slug}`).expect(200)).body;
    expect(data.variants.map((v) => v.title)).toEqual(['S / Black', 'M / Black']);
    expect(data.variants[0].hasBeenOrdered).toBeUndefined();
    expect(data.maxPrice).toBe(900); // the L / White at 1000 is inactive

    const admin = (await asAdmin('get', `/all/${product._id}`).expect(200)).body.data;
    expect(admin.variants).toHaveLength(3);
    expect(admin.variants[0].hasBeenOrdered).toBe(false);
  });

  it('hides a product whose variants are all inactive', async () => {
    const product = await createOk(simpleProduct());
    await asAdmin('patch', `/${product._id}/variants/${product.variants[0]._id}`).send({ isActive: false }).expect(200);

    await api().get(`${PRODUCTS}/${product.slug}`).expect(404);
    const list = (await api().get(PRODUCTS).expect(200)).body;
    expect(list.meta.total).toBe(0);
  });

  it('counts a product as in stock only if an ACTIVE variant has stock', async () => {
    // Active variant has 0 stock, inactive one has 5 -> not in stock.
    await createOk(
      simpleProduct({
        options: [{ name: 'Size', values: ['S', 'M'] }],
        variants: [
          { values: ['S'], price: 100, stock: 0 },
          { values: ['M'], price: 100, stock: 5, isActive: false },
        ],
      }),
    );
    await createOk(tshirt()); // has stock

    const res = await api().get(`${PRODUCTS}?inStock=true`).expect(200);
    expect(res.body.data.map((p) => p.name)).toEqual(['Classic Tee']);
  });

  it('filters and sorts by the cheapest variant price', async () => {
    await createOk(tshirt()); // from 750
    await createOk(simpleProduct()); // 350
    await createOk(simpleProduct({ name: 'Big Mug', variants: [{ price: 1200, stock: 1 }] }));

    const sorted = (await api().get(`${PRODUCTS}?sort=price`).expect(200)).body.data;
    expect(sorted.map((p) => p.minPrice)).toEqual([350, 750, 1200]);

    const filtered = (await api().get(`${PRODUCTS}?minPrice=500&maxPrice=1000`).expect(200)).body.data;
    expect(filtered.map((p) => p.name)).toEqual(['Classic Tee']);
  });

  it('finds products by variant SKU', async () => {
    await createOk(tshirt());
    await createOk(simpleProduct());
    const res = await api().get(`${PRODUCTS}?search=tee-l`).expect(200);
    expect(res.body.data.map((p) => p.name)).toEqual(['Classic Tee']);
  });
});

describe('PATCH /products/:id — product fields', () => {
  it('updates fields and renames the slug, leaving variants alone', async () => {
    const product = await createOk(tshirt());
    const res = await asAdmin('patch', `/${product._id}`).send({ name: 'Premium Tee', variants: [] }).expect(200);

    expect(res.body.data.slug).toBe('premium-tee');
    expect(res.body.data.variants).toHaveLength(3); // `variants` is not accepted here
  });
});

describe('pictures per option value (optionImages)', () => {
  const black = 'https://example.com/black.jpg';
  const white = 'https://example.com/white.jpg';
  const links = [
    { option: 'Colour', value: 'Black', image: black },
    { option: 'Colour', value: 'White', image: white },
  ];
  const withPictures = () => createOk(tshirt({ images: [black, white], optionImages: links }));
  const patch = (id, body) => asAdmin('patch', `/${id}`).send(body);

  it('saves them and shows them to the public', async () => {
    const product = await withPictures();
    const res = await api().get(`${PRODUCTS}/${product.slug}`).expect(200);
    expect(res.body.data.optionImages).toEqual(links);
  });

  it.each([
    ['a picture the product does not have', [{ option: 'Colour', value: 'Black', image: 'https://example.com/x.jpg' }]],
    ['an unknown value', [{ option: 'Colour', value: 'Pink', image: black }]],
    ['an unknown option', [{ option: 'Material', value: 'Black', image: black }]],
    ['two pictures for one value', [links[0], { ...links[0], image: white }]],
  ])('rejects %s', async (_, optionImages) => {
    const product = await withPictures();
    await patch(product._id, { optionImages }).expect(400);
  });

  it('drops the link when its picture is removed', async () => {
    const product = await withPictures();
    const res = await patch(product._id, { images: [white] }).expect(200);
    expect(res.body.data.optionImages).toEqual([links[1]]);
  });

  it('drops the link when its value is removed', async () => {
    const product = await createOk(
      tshirt({ images: [black], optionImages: [links[0]], variants: [{ values: ['L', 'White'], price: 900, stock: 1 }] }),
    );
    const res = await asAdmin('put', `/${product._id}/options`)
      .send({ options: [{ name: 'Size', values: ['S', 'M', 'L'] }, { name: 'Colour', values: ['White'] }] })
      .expect(200);
    expect(res.body.data.optionImages).toEqual([]);
  });
});

describe('variant endpoints', () => {
  it('adds a variant and updates the price range', async () => {
    const product = await createOk(tshirt());
    const res = await asAdmin('post', `/${product._id}/variants`)
      .send({ values: ['S', 'White'], price: 600, stock: 4 })
      .expect(201);

    expect(res.body.data.variants).toHaveLength(4);
    expect(res.body.data.minPrice).toBe(600);
  });

  it('refuses a variant that duplicates an existing combination', async () => {
    const product = await createOk(tshirt());
    await asAdmin('post', `/${product._id}/variants`).send({ values: ['S', 'Black'], price: 1, stock: 1 }).expect(400);
  });

  it('updates price and stock, recomputing finalPrice and the range', async () => {
    const product = await createOk(tshirt());
    const variantId = product.variants[1]._id; // M / Black, 900 -> 750

    const res = await asAdmin('patch', `/${product._id}/variants/${variantId}`)
      .send({ discountPrice: null, stock: 20 })
      .expect(200);

    const variant = res.body.data.variants[1];
    expect(variant).toMatchObject({ discountPrice: null, finalPrice: 900, stock: 20 });
    expect(res.body.data.minPrice).toBe(900);
  });

  it('checks a new discount against the saved price', async () => {
    const product = await createOk(tshirt());
    const res = await asAdmin('patch', `/${product._id}/variants/${product.variants[0]._id}`)
      .send({ discountPrice: 5000 })
      .expect(400);
    expect(errorPaths(res)).toContain('variants.0.discountPrice');
  });

  it('keeps the option values of an ordered variant fixed, but allows price/stock changes', async () => {
    const product = await createOk(tshirt());
    const variantId = product.variants[0]._id;
    await markOrdered(product._id, variantId);

    await asAdmin('patch', `/${product._id}/variants/${variantId}`).send({ values: ['L', 'Black'] }).expect(409);
    await asAdmin('patch', `/${product._id}/variants/${variantId}`).send({ values: ['S', 'Black'], stock: 50 }).expect(200);
  });

  it('deletes an unordered variant, refuses an ordered one and the last one', async () => {
    const product = await createOk(tshirt());
    const [first, second] = product.variants;
    await markOrdered(product._id, first._id);

    await asAdmin('delete', `/${product._id}/variants/${first._id}`).expect(409);
    const res = await asAdmin('delete', `/${product._id}/variants/${second._id}`).expect(200);
    expect(res.body.data.variants).toHaveLength(2);

    const mug = await createOk(simpleProduct());
    await asAdmin('delete', `/${mug._id}/variants/${mug.variants[0]._id}`).expect(400);
  });

  it('returns 404 for an unknown variant', async () => {
    const product = await createOk(tshirt());
    await asAdmin('patch', `/${product._id}/variants/${product._id}`).send({ stock: 1 }).expect(404);
  });
});

describe('PUT /products/:id/options', () => {
  const sizesAndColours = (sizes) => [
    { name: 'Size', values: sizes },
    { name: 'Colour', values: ['Black', 'White'] },
  ];

  it('adds a new value, even after orders', async () => {
    const product = await createOk(tshirt());
    await markOrdered(product._id, product.variants[0]._id);

    const res = await asAdmin('put', `/${product._id}/options`)
      .send({ options: sizesAndColours(['S', 'M', 'L', 'XL']) })
      .expect(200);
    expect(res.body.data.options[0].values).toContain('XL');
  });

  it('removes an unused value but not one a variant still uses', async () => {
    const product = await createOk(tshirt());

    await asAdmin('put', `/${product._id}/options`).send({ options: sizesAndColours(['S', 'M', 'L', 'XL']) }).expect(200);
    await asAdmin('put', `/${product._id}/options`).send({ options: sizesAndColours(['S', 'M', 'L']) }).expect(200);

    const res = await asAdmin('put', `/${product._id}/options`).send({ options: sizesAndColours(['M', 'L']) }).expect(400);
    expect(errorPaths(res)).toContain('variants.0.values'); // S / Black still uses "S"
  });

  it('restructures options only together with new variants', async () => {
    const product = await createOk(simpleProduct());
    const options = [{ name: 'Capacity', values: ['250ml', '400ml'] }];

    await asAdmin('put', `/${product._id}/options`).send({ options }).expect(400);

    const res = await asAdmin('put', `/${product._id}/options`)
      .send({
        options,
        variants: [
          { values: ['250ml'], price: 300, stock: 5 },
          { values: ['400ml'], price: 450, stock: 5 },
        ],
      })
      .expect(200);
    expect(res.body.data.variants.map((v) => v.title)).toEqual(['250ml', '400ml']);
    expect(res.body.data).toMatchObject({ minPrice: 300, maxPrice: 450 });
  });

  it('refuses to restructure an ordered product', async () => {
    const product = await createOk(simpleProduct());
    await markOrdered(product._id, product.variants[0]._id);

    await asAdmin('put', `/${product._id}/options`)
      .send({ options: [{ name: 'Capacity', values: ['250ml'] }], variants: [{ values: ['250ml'], price: 300, stock: 5 }] })
      .expect(409);
  });

  it('refuses replacement variants when the option names did not change', async () => {
    const product = await createOk(tshirt());
    await asAdmin('put', `/${product._id}/options`)
      .send({ options: sizesAndColours(['S', 'M', 'L']), variants: [{ values: ['S', 'Black'], price: 1, stock: 1 }] })
      .expect(400);
  });
});

describe('DELETE /products/:id', () => {
  it('deletes an unordered product and removes it from carts', async () => {
    const product = await createOk(simpleProduct());
    const { user } = await signInCustomer();
    await Cart.create({ user: user._id, items: [{ product: product._id, variant: product.variants[0]._id, quantity: 1 }] });

    await asAdmin('delete', `/${product._id}`).expect(200);
    expect(await Product.exists({ _id: product._id })).toBeNull();
    expect((await Cart.findOne({ user: user._id })).items).toHaveLength(0);
  });

  it('refuses to delete an ordered product', async () => {
    const product = await createOk(tshirt());
    await markOrdered(product._id, product.variants[2]._id);
    await asAdmin('delete', `/${product._id}`).expect(409);
  });
});
