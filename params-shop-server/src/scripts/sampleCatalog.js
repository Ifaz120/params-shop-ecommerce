// Sample categories + products for development, and the function that inserts them.
// Safe to run again: anything that already exists is skipped, never overwritten.
import { Category } from '../modules/category/category.model.js';
import { CategoryServices } from '../modules/category/category.service.js';
import { Product } from '../modules/product/product.model.js';
import { ProductServices } from '../modules/product/product.service.js';
import slugify from '../utils/slugify.js';

// Parents must come before their children.
export const CATEGORIES = [
  { name: 'Clothing' },
  { name: 'T-shirts', parent: 'Clothing' },
  { name: 'Panjabi', parent: 'Clothing' },
  { name: 'Shoes' },
  { name: 'Watches' },
  { name: 'Accessories' },
];

// Every combination of the option values becomes one variant. Prices are whole taka.
const buildVariants = (options, { sku, price, discountPrice = null, stock }) => {
  const combinations = options.reduce(
    (rows, option) => rows.flatMap((row) => option.values.map((value) => [...row, value])),
    [[]],
  );
  return combinations.map((values) => ({
    values,
    sku: [sku, ...values].join('-').replaceAll(' ', '').toUpperCase(),
    price,
    discountPrice,
    stock,
  }));
};

const product = ({ options = [], sku, price, discountPrice, stock = 20, ...details }) => ({
  ...details,
  options,
  variants: buildVariants(options, { sku, price, discountPrice, stock }),
});

const size = (...values) => ({ name: 'Size', values });
const colour = (...values) => ({ name: 'Colour', values });

export const PRODUCTS = [
  product({ name: 'Classic Cotton T-Shirt', category: 'T-shirts', brand: 'Params', isFeatured: true,
    description: 'Soft everyday cotton T-shirt with a regular fit.',
    options: [size('M', 'L', 'XL'), colour('Black', 'White')], sku: 'TS-CLASSIC', price: 450 }),
  product({ name: 'Graphic Print T-Shirt', category: 'T-shirts', brand: 'Params',
    description: 'Printed cotton T-shirt for casual wear.',
    options: [size('M', 'L')], sku: 'TS-GRAPHIC', price: 550, discountPrice: 480 }),
  product({ name: 'Embroidered Cotton Panjabi', category: 'Panjabi', brand: 'Params', isFeatured: true,
    description: 'Cotton panjabi with fine embroidery on the collar and placket.',
    options: [size('40', '42', '44')], sku: 'PJ-EMB', price: 1850, discountPrice: 1650 }),
  product({ name: 'Everyday Sneakers', category: 'Shoes', brand: 'StepUp', isFeatured: true,
    description: 'Lightweight sneakers with a cushioned sole.',
    options: [size('40', '41', '42', '43')], sku: 'SH-SNEAK', price: 2200 }),
  product({ name: 'Leather Sandals', category: 'Shoes', brand: 'StepUp',
    description: 'Hand-finished leather sandals.',
    options: [size('40', '41', '42')], sku: 'SH-SANDAL', price: 1200 }),
  product({ name: 'Analog Wrist Watch', category: 'Watches', brand: 'Tempo', isFeatured: true,
    description: 'Simple analog watch with a stainless steel case.',
    options: [colour('Black', 'Brown')], sku: 'WT-ANALOG', price: 1500 }),
  // No options -> exactly one "default" variant.
  product({ name: 'Canvas Backpack', category: 'Accessories', brand: 'Params', isFeatured: true,
    description: 'Durable canvas backpack with a padded laptop pocket.', sku: 'AC-BACKPACK', price: 1300 }),
  product({ name: 'Leather Wallet', category: 'Accessories', brand: 'Params',
    description: 'Slim bifold leather wallet.', sku: 'AC-WALLET', price: 650, stock: 3 }),
];

// Goes through the same services as the admin API, so slugs and variant rules apply.
export const seedCatalog = async () => {
  const created = { categories: 0, products: 0 };
  const categoryIds = new Map(); // name -> id

  for (const { name, parent } of CATEGORIES) {
    let category = await Category.findOne({ slug: slugify(name) });
    if (!category) {
      category = await CategoryServices.createCategory({ name, parent: parent ? categoryIds.get(parent) : null });
      created.categories += 1;
    }
    categoryIds.set(name, category._id.toString());
  }

  for (const item of PRODUCTS) {
    if (await Product.exists({ slug: slugify(item.name) })) continue;
    await ProductServices.createProduct({ ...item, category: categoryIds.get(item.category) });
    created.products += 1;
  }

  return created;
};
