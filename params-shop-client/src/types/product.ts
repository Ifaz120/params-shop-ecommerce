// Mirrors params-shop-server/src/modules/product/product.model.js
import type { CategoryRef } from './category';

// A way the product varies, e.g. { name: 'Size', values: ['S', 'M', 'L'] }.
export type ProductOption = {
  name: string;
  values: string[];
};

// One buyable combination. `values` line up with product.options by position:
// options [Size, Colour] + values ['M', 'Black'] -> Size = M, Colour = Black.
// A product without options has one variant with values [] and title "Default".
export type ProductVariant = {
  _id: string;
  values: string[];
  title: string; // "M / Black" or "Default"
  sku: string | null;
  price: number; // whole taka
  discountPrice: number | null;
  finalPrice: number; // what the customer pays (discountPrice ?? price)
  stock: number;
  isActive: boolean;
  hasBeenOrdered?: boolean; // admin responses only
};

// "When the customer picks Colour = Black, show this picture" (one of product.images).
export type OptionImage = { option: string; value: string; image: string };

export type Product = {
  _id: string;
  name: string;
  slug: string;
  description: string;
  category: CategoryRef; // populated by the API
  brand?: string;
  images: string[];
  optionImages?: OptionImage[];
  tags: string[];
  options: ProductOption[];
  variants: ProductVariant[]; // public responses: active variants only
  minPrice: number | null; // cheapest active variant ("from ৳750"); null = nothing to buy
  maxPrice: number | null;
  ratings: { average: number; count: number };
  isFeatured: boolean;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

export type ProductSort = 'newest' | 'price' | '-price' | 'rating' | 'name';

// Query string accepted by GET /products.
export type ProductQuery = {
  search?: string;
  category?: string; // category slug
  brand?: string; // comma-separated
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  featured?: boolean;
  sort?: ProductSort;
  page?: number;
  limit?: number;
};
