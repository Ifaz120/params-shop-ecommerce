// Slugs that would clash with fixed routes (GET /products/all is the admin list).
export const RESERVED_PRODUCT_SLUGS = ['all'];

// Limits that keep a product manageable (and its document small).
export const MAX_OPTIONS = 3; // e.g. Size, Colour, Material
export const MAX_OPTION_VALUES = 50; // values per option
export const MAX_VARIANTS = 100; // buyable combinations per product

// ?sort=<key> -> MongoDB sort object. _id is a tie-breaker so pagination is stable
// (without it, products with the same price could jump between pages).
// Price sorting uses minPrice: the cheapest active variant ("from ৳850").
export const PRODUCT_SORT_OPTIONS = {
  newest: { createdAt: -1, _id: -1 },
  price: { minPrice: 1, _id: 1 },
  '-price': { minPrice: -1, _id: -1 },
  rating: { 'ratings.average': -1, _id: -1 },
  name: { name: 1, _id: 1 },
};
