// Sample catalogue: inserts valid data and is safe to run again.
import { describe, expect, it } from 'vitest';
import { Product } from '../src/modules/product/product.model.js';
import { CATEGORIES, PRODUCTS, seedCatalog } from '../src/scripts/sampleCatalog.js';
import { api } from './helpers.js';

describe('sample catalogue', () => {
  it('adds every category and product, visible through the public API', async () => {
    expect(await seedCatalog()).toEqual({ categories: CATEGORIES.length, products: PRODUCTS.length });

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

    expect(await seedCatalog()).toEqual({ categories: 0, products: 0 });
    expect(await Product.countDocuments()).toBe(PRODUCTS.length);
    expect((await Product.findOne({ slug: 'leather-wallet' })).description).toBe('Edited by admin');
  });
});
