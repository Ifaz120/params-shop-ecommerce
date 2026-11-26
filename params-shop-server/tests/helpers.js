// Small helpers shared by all test files.
import request from 'supertest';
import app from '../src/app.js';
import { User } from '../src/modules/user/user.model.js';
import { USER_ROLE } from '../src/modules/user/user.constant.js';
import { createAuthTokens } from '../src/modules/auth/auth.utils.js';
import { Category } from '../src/modules/category/category.model.js';
import { Product } from '../src/modules/product/product.model.js';

// supertest calls the Express app directly — no real port, no running server needed.
export const api = () => request(app);

// "Authorization: Bearer <token>" header for protected routes.
export const bearer = (token) => ({ Authorization: `Bearer ${token}` });

let counter = 0;
const uniqueEmail = (prefix) => `${prefix}${++counter}@test.com`;

// A signed-in customer, without going through Google (auth.test.js covers that).
// Returns { user, accessToken, cookie }.
export const signInCustomer = async (overrides = {}) => {
  const email = uniqueEmail('customer');
  const user = await User.create({ name: 'Test Customer', email, googleId: `google-${email}`, ...overrides });
  const { accessToken, refreshToken } = createAuthTokens(user);
  return { user: user.toJSON({ flattenObjectIds: true }), accessToken, cookie: [`refreshToken=${refreshToken}`] };
};

// Admins can't register through the API (role is never accepted from the client),
// so we create one straight in the database, then log in through the API.
export const createAdmin = async () => {
  const email = uniqueEmail('admin');
  const password = 'admin123';
  await User.create({ name: 'Test Admin', email, password, role: USER_ROLE.admin });
  const res = await api().post('/api/v1/auth/login').send({ email, password }).expect(200);
  return { ...res.body.data, password, cookie: res.headers['set-cookie'] };
};

// Creates a category straight in the database (category endpoints have their own tests).
export const createCategory = async (overrides = {}) => {
  const name = overrides.name ?? `Category ${++counter}`;
  return Category.create({ name, slug: name.toLowerCase().replace(/\s+/g, '-'), ...overrides });
};

// Creates a product straight in the database. Default: a T-shirt with Size × Colour variants.
//   variants[0] S / Black  900, stock 5
//   variants[1] M / Black  900 -> 750 on sale, stock 2
//   variants[2] L / White  1000, stock 0
export const createProduct = async (overrides = {}) => {
  const category = overrides.category ?? (await createCategory())._id;
  const n = ++counter;
  return Product.create({
    name: `Classic Tee ${n}`,
    slug: `classic-tee-${n}`,
    description: 'Soft cotton t-shirt for everyday wear.',
    category,
    options: [
      { name: 'Size', values: ['S', 'M', 'L'] },
      { name: 'Colour', values: ['Black', 'White'] },
    ],
    variants: [
      { values: ['S', 'Black'], price: 900, stock: 5 },
      { values: ['M', 'Black'], price: 900, discountPrice: 750, stock: 2 },
      { values: ['L', 'White'], price: 1000, stock: 0 },
    ],
    ...overrides,
  });
};
