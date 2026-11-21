// Slugs that would clash with fixed routes like GET /categories/all.
// A category named "All" would get slug "all" and be unreachable via GET /:slug, so we forbid it.
export const RESERVED_CATEGORY_SLUGS = ['all'];
