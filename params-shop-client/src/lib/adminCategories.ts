// The category tree as the admin page needs it. Plain functions, no React.
import type { AdminCategory } from '../types/category';

export const MAX_CATEGORY_DEPTH = 3; // same as the server's category.constant.js

const childrenOf = (all: AdminCategory[], id: string | null) =>
  all.filter((c) => (c.parent?._id ?? null) === id).sort((a, b) => a.name.localeCompare(b.name));

export type CategoryRow = {
  category: AdminCategory;
  path: string; // "Men › Clothing"
  hiddenByParent: boolean; // a category above it is hidden, so customers don't see this one either
};

// Tree order: every category directly followed by its sub-categories.
export const categoryRows = (all: AdminCategory[]) => {
  const rows: CategoryRow[] = [];
  const walk = (parentId: string | null, above: string, hiddenByParent: boolean) => {
    for (const category of childrenOf(all, parentId)) {
      const path = above ? `${above} › ${category.name}` : category.name;
      rows.push({ category, path, hiddenByParent });
      walk(category._id, path, hiddenByParent || !category.isActive);
    }
  };
  walk(null, '', false);
  return rows;
};

// How many levels a category and its sub-categories take up (1 = none below).
const heightOf = (all: AdminCategory[], id: string): number =>
  1 + Math.max(0, ...childrenOf(all, id).map((c) => heightOf(all, c._id)));

// Where `category` (null = a new one) may go: not under itself, and nothing may end up on a 4th level.
// The server checks the same; this only keeps impossible choices out of the list.
export const parentChoices = (all: AdminCategory[], category: AdminCategory | null) => {
  const height = category ? heightOf(all, category._id) : 1;
  const own = new Set<string>();
  const collect = (id: string) => {
    own.add(id);
    childrenOf(all, id).forEach((c) => collect(c._id));
  };
  if (category) collect(category._id);
  return categoryRows(all).filter(({ category: c }) => !own.has(c._id) && c.depth + height <= MAX_CATEGORY_DEPTH);
};
