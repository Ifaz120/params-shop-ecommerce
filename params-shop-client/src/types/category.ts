// Mirrors params-shop-server/src/modules/category/category.model.js
// (JSON turns ObjectIds and Dates into strings).

export type CategoryRef = { _id: string; name: string; slug: string };

export type Category = {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  image?: string | null;
  parent: CategoryRef | null; // populated by the API
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

// GET /categories/:slug also returns the path above it and its visible sub-categories.
export type CategoryDetails = Category & {
  breadcrumbs: CategoryRef[]; // top level first, e.g. [Men, Clothing] for T-shirts
  children: { _id: string; name: string; slug: string; image: string | null }[];
};

// GET /categories/tree — nested, at most 3 levels, only visible categories.
export type CategoryTreeNode = {
  _id: string;
  name: string;
  slug: string;
  image: string | null;
  children: CategoryTreeNode[];
};

// GET /categories/all (admin) adds the level: 1 = top, 2 = sub, 3 = sub-sub.
export type AdminCategory = Category & { depth: 1 | 2 | 3 };
