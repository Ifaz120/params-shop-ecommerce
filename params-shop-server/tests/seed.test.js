// Sample catalogue: inserts valid data and is safe to run again.
import { describe, expect, it } from 'vitest';
import { Category } from '../src/modules/category/category.model.js';
import { Product } from '../src/modules/product/product.model.js';
import { CATEGORIES, PRODUCTS, seedCatalog } from '../src/scripts/sampleCatalog.js';
import { api } from './helpers.js';

describe('sample catalogue', () => {
  it('adds every category and product, visible through the public API', async () => {
    expect(await seedCatalog()).toEqual({ categories: CATEGORIES.length, products: PRODUCTS.length, photos: 0 });

    const all = await api().get('/api/v1/products?limit=50').expect(200);
    expect(all.body.meta.total).toBe(PRODUCTS.length);

    // Parent category includes its sub-categories' products.
    const clothing = await api().get('/api/v1/products?category=clothing').expect(200);
    expect(clothing.body.meta.total).toBe(3);

    const featured = await api().get('/api/v1/products?featured=true').expect(200);
    expect(featured.body.meta.total).toBe(PRODUCTS.filter((p) => p.isFeatured).length);
  });

  it('adds nothing the second time and keeps existing changes', async () => {
    await seedCatalog();
    await Product.updateOne({ slug: 'leather-wallet' }, { description: 'Edited by admin' });

    expect(await seedCatalog()).toEqual({ categories: 0, products: 0, photos: 0 });
    expect(await Product.countDocuments()).toBe(PRODUCTS.length);
    expect((await Product.findOne({ slug: 'leather-wallet' })).description).toBe('Edited by admin');
  });

  it('every sample product and category has a photo', async () => {
    await seedCatalog();
    const products = await api().get('/api/v1/products?limit=50').expect(200);
    for (const p of products.body.data) expect(p.images.length).toBeGreaterThan(0);
    for (const c of await Category.find()) expect(c.image).toMatch(/^https:\/\/images\.unsplash\.com\//);
  });

  it('gives photos to existing sample items that have none, but never replaces photos', async () => {
    await seedCatalog();
    // As if seeded before photos existed:
    await Product.updateMany({}, { images: [] });
    await Category.updateMany({}, { $unset: { image: 1 } });
    // ...and an admin has since added their own photo to one product.
    const own = 'https://example.com/my-wallet.jpg';
    await Product.updateOne({ slug: 'leather-wallet' }, { images: [own] });

    expect(await seedCatalog()).toEqual({
      categories: 0,
      products: 0,
      photos: CATEGORIES.length + PRODUCTS.length - 1,
    });
    expect((await Product.findOne({ slug: 'leather-wallet' })).images).toEqual([own]);
    expect((await Product.findOne({ slug: 'canvas-backpack' })).images.length).toBe(1);
    expect(await Category.countDocuments({ image: { $exists: true } })).toBe(CATEGORIES.length);
  });
});
