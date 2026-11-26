// Slugs that would clash with fixed routes like GET /categories/all and /categories/tree.
// A category named "All" would get slug "all" and be unreachable via GET /:slug, so we forbid it.
export const RESERVED_CATEGORY_SLUGS = ['all', 'tree'];

// Men › Clothing › T-shirts = 3 levels. Enough for a supershop, and keeps menus and breadcrumbs simple.
export const MAX_CATEGORY_DEPTH = 3;

// Fields we load when working with the whole tree in memory (categories are a small collection).
export const CATEGORY_TREE_FIELDS = 'name slug image parent isActive';
