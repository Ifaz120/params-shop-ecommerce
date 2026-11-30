// Sample categories + products for development, and the function that inserts them.
// Safe to run again: anything that already exists is skipped, never overwritten —
// except that sample items still without photos get the sample photos.
// Photos: free Unsplash images (Unsplash License: free for commercial use, no credit required).
// Placeholders until real product photos are uploaded (Cloudinary step).
import { Category } from '../modules/category/category.model.js';
import { CategoryServices } from '../modules/category/category.service.js';
import { Product } from '../modules/product/product.model.js';
import { ProductServices } from '../modules/product/product.service.js';
import slugify from '../utils/slugify.js';

// The image CDN resizes on request; 1200px wide is plenty, Next.js makes smaller copies from it.
const unsplash = (id) => `https://images.unsplash.com/photo-${id}?auto=format&fit=crop&w=1200&q=80`;

// Parents must come before their children.
export const CATEGORIES = [
  { name: 'Clothing', image: unsplash('1521572163474-6864f9cf17ab') },
  { name: 'T-shirts', parent: 'Clothing', image: unsplash('1583743814966-8936f5b7be1a') },
  { name: 'Panjabi', parent: 'Clothing', image: unsplash('1743757452117-936ea69be6af') },
  { name: 'Shoes', image: unsplash('1525966222134-fcfa99b8ae77') },
  { name: 'Watches', image: unsplash('1524592094714-0f0654e20314') },
  { name: 'Accessories', image: unsplash('1553062407-98eeb64c6a62') },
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
// Which photo shows for which colour.
const byColour = (...pairs) => pairs.map(([value, id]) => ({ option: 'Colour', value, image: unsplash(id) }));

export const PRODUCTS = [
  product({ name: 'Classic Cotton T-Shirt', category: 'T-shirts', brand: 'Params', isFeatured: true,
    description: 'Soft everyday cotton T-shirt with a regular fit.',
    options: [size('M', 'L', 'XL'), colour('Black', 'White')], sku: 'TS-CLASSIC', price: 450,
    images: [unsplash('1583743814966-8936f5b7be1a'), unsplash('1521572163474-6864f9cf17ab')],
    optionImages: byColour(['Black', '1583743814966-8936f5b7be1a'], ['White', '1521572163474-6864f9cf17ab']) }),
  product({ name: 'Graphic Print T-Shirt', category: 'T-shirts', brand: 'Params',
    description: 'Printed cotton T-shirt for casual wear.',
    options: [size('M', 'L')], sku: 'TS-GRAPHIC', price: 550, discountPrice: 480,
    images: [unsplash('1576566588028-4147f3842f27')] }),
  product({ name: 'Embroidered Cotton Panjabi', category: 'Panjabi', brand: 'Params', isFeatured: true,
    description: 'Cotton panjabi with fine embroidery on the collar and placket.',
    options: [size('40', '42', '44')], sku: 'PJ-EMB', price: 1850, discountPrice: 1650,
    images: [unsplash('1651646781428-18b47ae1e17b'), unsplash('1743757452117-936ea69be6af')] }),
  product({ name: 'Everyday Sneakers', category: 'Shoes', brand: 'StepUp', isFeatured: true,
    description: 'Lightweight sneakers with a cushioned sole.',
    options: [size('40', '41', '42', '43')], sku: 'SH-SNEAK', price: 2200,
    images: [unsplash('1525966222134-fcfa99b8ae77'), unsplash('1549298916-b41d501d3772')] }),
  product({ name: 'Leather Sandals', category: 'Shoes', brand: 'StepUp',
    description: 'Hand-finished leather sandals.',
    options: [size('40', '41', '42')], sku: 'SH-SANDAL', price: 1200,
    images: [unsplash('1603487742131-4160ec999306')] }),
  product({ name: 'Analog Wrist Watch', category: 'Watches', brand: 'Tempo', isFeatured: true,
    description: 'Simple analog watch with a stainless steel case.',
    options: [colour('Black', 'Brown')], sku: 'WT-ANALOG', price: 1500,
    images: [unsplash('1597806193787-6feafde0b613'), unsplash('1524592094714-0f0654e20314')],
    optionImages: byColour(['Black', '1597806193787-6feafde0b613'], ['Brown', '1524592094714-0f0654e20314']) }),
  // No options -> exactly one "default" variant.
  product({ name: 'Canvas Backpack', category: 'Accessories', brand: 'Params', isFeatured: true,
    description: 'Durable canvas backpack with a padded laptop pocket.', sku: 'AC-BACKPACK', price: 1300,
    images: [unsplash('1553062407-98eeb64c6a62')] }),
  product({ name: 'Leather Wallet', category: 'Accessories', brand: 'Params',
    description: 'Slim bifold leather wallet.', sku: 'AC-WALLET', price: 650, stock: 3,
    images: [unsplash('1627123424574-724758594e93')] }),
];

// Goes through the same services as the admin API, so slugs and variant rules apply.
export const seedCatalog = async () => {
  const created = { categories: 0, products: 0, photos: 0 };
  const categoryIds = new Map(); // name -> id

  for (const { name, parent, image } of CATEGORIES) {
    let category = await Category.findOne({ slug: slugify(name) });
    if (!category) {
      category = await CategoryServices.createCategory({ name, image, parent: parent ? categoryIds.get(parent) : null });
      created.categories += 1;
    } else if (!category.image) {
      await Category.updateOne({ _id: category._id }, { image });
      created.photos += 1;
    }
    categoryIds.set(name, category._id.toString());
  }

  for (const item of PRODUCTS) {
    const slug = slugify(item.name);
    if (await Product.exists({ slug })) {
      // Only products that still have no photos at all — an admin's own photos are never replaced.
      const { modifiedCount } = await Product.updateOne({ slug, images: { $size: 0 } }, { images: item.images });
      created.photos += modifiedCount;
      continue;
    }
    await ProductServices.createProduct({ ...item, category: categoryIds.get(item.category) });
    created.products += 1;
  }

  return created;
};
