// Helpers for working with the category TREE.
// Categories are few (dozens, maybe a few hundred), so we load them all once and walk the tree
// in JavaScript instead of running one database query per level.
import { MAX_CATEGORY_DEPTH } from './category.constant.js';

// Builds lookups over a list of categories (plain objects with _id, parent, isActive...).
export const indexCategories = (categories) => {
  const byId = new Map(categories.map((c) => [c._id.toString(), c]));
  const childrenOf = new Map();
  for (const category of categories) {
    const key = category.parent?.toString() ?? 'root';
    if (!childrenOf.has(key)) childrenOf.set(key, []);
    childrenOf.get(key).push(category);
  }

  const get = (id) => (id ? byId.get(id.toString()) : undefined);
  const parentOf = (category) => get(category.parent);
  const childrenOfCategory = (category) => childrenOf.get(category._id.toString()) ?? [];

  // [top, ..., parent] — e.g. for T-shirts: [Men, Clothing]
  const ancestorsOf = (category) => {
    const ancestors = [];
    for (let p = parentOf(category); p; p = parentOf(p)) ancestors.unshift(p);
    return ancestors;
  };

  // 1 = top level, 2 = sub-category, 3 = sub-sub-category
  const depthOf = (category) => ancestorsOf(category).length + 1;

  // How many levels this category and its sub-categories take up (1 = no sub-categories).
  const heightOf = (category) => 1 + Math.max(0, ...childrenOfCategory(category).map(heightOf));

  // Visible to customers only if it AND every category above it is active.
  // So hiding "Men" hides "Men › Clothing › T-shirts" too, without touching their own isActive.
  const isBranchActive = (category) => [...ancestorsOf(category), category].every((c) => c.isActive);

  // The category itself + every category below it (any depth).
  const descendantsOf = (category) => [category, ...childrenOfCategory(category).flatMap(descendantsOf)];

  const roots = () => childrenOf.get('root') ?? [];
  const all = () => categories;

  return { get, all, ancestorsOf, depthOf, heightOf, isBranchActive, descendantsOf, childrenOfCategory, roots };
};

// For documents that reference a category (products): populate the category AND the categories
// above it, so we can check the whole branch is active. A category has at most
// MAX_CATEGORY_DEPTH - 1 ancestors, so we nest that many "parent" populates:
//   category -> parent -> parent
export const categoryBranchPopulate = (select = 'name slug isActive parent') => {
  let ancestors; // built from the top-most ancestor down
  for (let i = 0; i < MAX_CATEGORY_DEPTH - 1; i++) {
    ancestors = { path: 'parent', select: 'isActive parent', ...(ancestors && { populate: ancestors }) };
  }
  return { path: 'category', select, ...(ancestors && { populate: ancestors }) };
};

// Works on a category populated with categoryBranchPopulate().
export const isPopulatedBranchActive = (category) => {
  for (let c = category; c; c = c.parent) if (c.isActive === false) return false;
  return Boolean(category);
};
