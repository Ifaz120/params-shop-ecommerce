// Category module: CRUD, slugs, max 3 levels, loops, tree/breadcrumbs, hidden branches.
import { beforeEach, describe, expect, it } from 'vitest';
import { Category } from '../src/modules/category/category.model.js';
import { Product } from '../src/modules/product/product.model.js';
import { api, bearer, createAdmin, createProduct, signInCustomer } from './helpers.js';

const CATEGORIES = '/api/v1/categories';

let adminToken;

beforeEach(async () => {
  ({ accessToken: adminToken } = await createAdmin());
});

const create = (body) => api().post(CATEGORIES).set(bearer(adminToken)).send(body);
const createOk = async (name, parent = null) =>
  (await create({ name, ...(parent && { parent: parent._id }) }).expect(201)).body.data;
const update = (id, body) => api().patch(`${CATEGORIES}/${id}`).set(bearer(adminToken)).send(body);

// Men › Clothing › T-shirts
const buildBranch = async () => {
  const men = await createOk('Men');
  const clothing = await createOk('Clothing', men);
  const tshirts = await createOk('T-shirts', clothing);
  return { men, clothing, tshirts };
};

describe('create / update / delete', () => {
  it('creates a category with a slug from its name', async () => {
    const category = await createOk('Men Shoes');
    expect(category).toMatchObject({ name: 'Men Shoes', slug: 'men-shoes', parent: null, isActive: true });
  });

  it('is admin only', async () => {
    const { accessToken } = await signInCustomer();
    await api().post(CATEGORIES).set(bearer(accessToken)).send({ name: 'Men' }).expect(403);
  });

  it('rejects duplicate and reserved names', async () => {
    await createOk('Men');
    await create({ name: 'Men' }).expect(409);
    await create({ name: 'All' }).expect(400);
    await create({ name: 'Tree' }).expect(400);
  });

  it('renames with a new slug', async () => {
    const men = await createOk('Men');
    const res = await update(men._id, { name: 'Men Fashion' }).expect(200);
    expect(res.body.data.slug).toBe('men-fashion');
  });

  it('refuses to delete a category with sub-categories or products, deletes an empty one', async () => {
    const { men, tshirts } = await buildBranch();
    await createProduct({ category: tshirts._id });

    await api().delete(`${CATEGORIES}/${men._id}`).set(bearer(adminToken)).expect(409); // has sub-categories
    await api().delete(`${CATEGORIES}/${tshirts._id}`).set(bearer(adminToken)).expect(409); // has products

    const empty = await createOk('Empty');
    await api().delete(`${CATEGORIES}/${empty._id}`).set(bearer(adminToken)).expect(200);
  });
});

describe('at most 3 levels', () => {
  it('allows Men › Clothing › T-shirts but not a 4th level', async () => {
    const { tshirts } = await buildBranch();
    const res = await create({ name: 'V-neck', parent: tshirts._id }).expect(400);
    expect(res.body.message).toMatch(/at most 3 levels/);
  });

  it('refuses to move a branch where its deepest category would end up on level 4', async () => {
    const { men } = await buildBranch(); // Men has 2 levels below it -> height 3
    const women = await createOk('Women');
    await update(men._id, { parent: women._id }).expect(400); // would become Women › Men › Clothing › T-shirts
  });

  it('allows moving a branch that still fits', async () => {
    const { clothing } = await buildBranch(); // Clothing › T-shirts = height 2
    const women = await createOk('Women');
    const res = await update(clothing._id, { parent: women._id }).expect(200);
    expect(res.body.data.parent).toMatchObject({ name: 'Women' });
  });

  it('refuses loops', async () => {
    const { men, tshirts } = await buildBranch();
    await update(men._id, { parent: men._id }).expect(400);
    const res = await update(men._id, { parent: tshirts._id }).expect(400);
    expect(res.body.message).toBe('A category cannot be moved under its own sub-category');
  });

  it('turns a category back into a top-level one', async () => {
    const { clothing } = await buildBranch();
    const res = await update(clothing._id, { parent: null }).expect(200);
    expect(res.body.data.parent).toBeNull();
  });

  it('shows admins the depth of every category', async () => {
    await buildBranch();
    const res = await api().get(`${CATEGORIES}/all`).set(bearer(adminToken)).expect(200);
    const depths = Object.fromEntries(res.body.data.map((c) => [c.name, c.depth]));
    expect(depths).toEqual({ Men: 1, Clothing: 2, 'T-shirts': 3 });
  });
});

describe('public views', () => {
  it('returns the nested tree for menus, sorted by name', async () => {
    await buildBranch();
    await createOk('Accessories');

    const res = await api().get(`${CATEGORIES}/tree`).expect(200);
    expect(res.body.data).toEqual([
      expect.objectContaining({ name: 'Accessories', children: [] }),
      expect.objectContaining({
        name: 'Men',
        children: [
          expect.objectContaining({ name: 'Clothing', children: [expect.objectContaining({ name: 'T-shirts', children: [] })] }),
        ],
      }),
    ]);
  });

  it('gives a category page its breadcrumbs and sub-categories', async () => {
    const { tshirts } = await buildBranch();
    const clothing = (await api().get(`${CATEGORIES}/clothing`).expect(200)).body.data;
    expect(clothing.breadcrumbs.map((b) => b.name)).toEqual(['Men']);
    expect(clothing.children.map((c) => c.name)).toEqual(['T-shirts']);

    const deepest = (await api().get(`${CATEGORIES}/${tshirts.slug}`).expect(200)).body.data;
    expect(deepest.breadcrumbs.map((b) => b.slug)).toEqual(['men', 'clothing']);
  });

  it('lists top-level categories with ?parent=root', async () => {
    await buildBranch();
    const res = await api().get(`${CATEGORIES}?parent=root`).expect(200);
    expect(res.body.data.map((c) => c.name)).toEqual(['Men']);
  });
});

describe('hiding a category hides its whole branch', () => {
  let branch;
  let product;

  beforeEach(async () => {
    branch = await buildBranch();
    product = await createProduct({ category: branch.tshirts._id });
    await update(branch.men._id, { isActive: false }).expect(200); // hide the TOP only
  });

  it('hides the sub-categories from the tree, lists and pages', async () => {
    expect((await api().get(`${CATEGORIES}/tree`).expect(200)).body.data).toEqual([]);
    expect((await api().get(CATEGORIES).expect(200)).body.data).toEqual([]);
    await api().get(`${CATEGORIES}/t-shirts`).expect(404);
  });

  it('hides the products from browsing and their product pages', async () => {
    expect((await api().get('/api/v1/products').expect(200)).body.meta.total).toBe(0);
    expect((await api().get('/api/v1/products?category=t-shirts').expect(200)).body.meta.total).toBe(0);
    await api().get(`/api/v1/products/${product.slug}`).expect(404);
  });

  it('stops the products being added to a cart, and flags them in existing carts', async () => {
    const { accessToken } = await signInCustomer();
    const add = () =>
      api()
        .post('/api/v1/cart/items')
        .set(bearer(accessToken))
        .send({ productId: product._id.toString(), variantId: product.variants[0]._id.toString(), quantity: 1 });

    await add().expect(404);

    await update(branch.men._id, { isActive: true }).expect(200);
    await add().expect(200);
    await update(branch.clothing._id, { isActive: false }).expect(200); // hide the MIDDLE level
    const cart = (await api().get('/api/v1/cart').set(bearer(accessToken)).expect(200)).body.data;
    expect(cart.items[0].issue).toBe('unavailable');
  });

  it('keeps everyone’s own isActive untouched, so showing the top again restores the branch', async () => {
    expect(await Category.countDocuments({ isActive: true })).toBe(2); // Clothing + T-shirts unchanged
    await update(branch.men._id, { isActive: true }).expect(200);
    await api().get(`/api/v1/products/${product.slug}`).expect(200);
  });

  it('still shows admins everything', async () => {
    const res = await api().get('/api/v1/products/all').set(bearer(adminToken)).expect(200);
    expect(res.body.meta.total).toBe(1);
    expect(await Product.countDocuments()).toBe(1);
  });
});

describe('category picture', () => {
  const image = 'https://images.example.com/shoes.jpg';

  it('can be set and then removed with an empty value', async () => {
    const created = (await create({ name: 'Shoes', image }).expect(201)).body.data;
    expect(created.image).toBe(image);
    const res = await update(created._id, { image: '' }).expect(200);
    expect(res.body.data.image).toBeNull();
  });

  it('is left alone when not sent, and must be a link', async () => {
    const created = (await create({ name: 'Shoes', image }).expect(201)).body.data;
    const res = await update(created._id, { name: 'Footwear' }).expect(200);
    expect(res.body.data.image).toBe(image);
    await update(created._id, { image: 'not a link' }).expect(400);
  });
});
