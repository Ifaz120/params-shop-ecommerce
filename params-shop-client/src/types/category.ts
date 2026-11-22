// Mirrors params-shop-server/src/modules/category/category.model.js
// (JSON turns ObjectIds and Dates into strings).

export type CategoryRef = { _id: string; name: string; slug: string };

export type Category = {
  _id: string;
  name: string;
  slug: string;
  description?: string;
  image?: string;
  parent: CategoryRef | null; // populated by the API
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
};

// GET /categories/:slug also returns the active sub-categories.
export type CategoryDetails = Category & {
  children: Pick<Category, '_id' | 'name' | 'slug' | 'image'>[];
};
