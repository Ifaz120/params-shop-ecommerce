// Mirrors params-shop-server/src/modules/product/product.model.js
import type { CategoryRef } from './category';

export type Product = {
  _id: string;
  name: string;
  slug: string;
  description: string;
  price: number;
  discountPrice?: number;
  finalPrice: number; // what the customer pays (discountPrice ?? price)
  category: CategoryRef; // populated by the API
  brand?: string;
  images: string[];
  stock: number;
  sku?: string;
  tags: string[];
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
