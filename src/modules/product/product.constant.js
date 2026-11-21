// Slugs that would clash with fixed routes (GET /products/all is the admin list).
export const RESERVED_PRODUCT_SLUGS = ['all'];

// ?sort=<key> -> MongoDB sort object. _id is a tie-breaker so pagination is stable
// (without it, products with the same price could jump between pages).
export const PRODUCT_SORT_OPTIONS = {
  newest: { createdAt: -1, _id: -1 },
  price: { finalPrice: 1, _id: 1 },
  '-price': { finalPrice: -1, _id: -1 },
  rating: { 'ratings.average': -1, _id: -1 },
  name: { name: 1, _id: 1 },
};
