// SERVICE = business logic + database work. Knows nothing about req/res.
import { status as httpStatus } from 'http-status';
import AppError from '../../errors/AppError.js';
import slugify from '../../utils/slugify.js';
import { Product } from '../product/product.model.js';
import { Category } from './category.model.js';
import { CATEGORY_TREE_FIELDS, MAX_CATEGORY_DEPTH, RESERVED_CATEGORY_SLUGS } from './category.constant.js';
import { indexCategories } from './category.utils.js';

// Only show the parent's name + slug, not the whole parent document.
const PARENT_FIELDS = 'name slug';

const makeSlug = (name) => {
  const slug = slugify(name);
  if (!slug) throw new AppError(httpStatus.BAD_REQUEST, 'Name must contain letters or numbers');
  if (RESERVED_CATEGORY_SLUGS.includes(slug)) {
    throw new AppError(httpStatus.BAD_REQUEST, `"${name}" is a reserved name, choose another`);
  }
  return slug;
};

// The whole tree, loaded once per request (categories are a small collection).
const loadCategoryIndex = async () => indexCategories(await Category.find().select(CATEGORY_TREE_FIELDS).lean());

// Checks a (new) parent for a category:
//  - it exists,
//  - no loop like  Shoes -> Running -> Shoes  (which would break every tree on the frontend),
//  - the result is at most MAX_CATEGORY_DEPTH levels deep. When MOVING a category, its
//    sub-categories move with it, so the deepest of them must still fit.
const assertValidParent = async (parentId, categoryId = null) => {
  if (!parentId) return; // null/undefined = top-level: always fine (height is already ≤ 3)

  if (categoryId && parentId === categoryId.toString()) {
    throw new AppError(httpStatus.BAD_REQUEST, 'A category cannot be its own parent');
  }

  const tree = await loadCategoryIndex();
  const parent = tree.get(parentId);
  if (!parent) throw new AppError(httpStatus.NOT_FOUND, 'Parent category not found');

  const category = categoryId ? tree.get(categoryId) : null;
  if (category && tree.ancestorsOf(parent).some((a) => a._id.toString() === categoryId.toString())) {
    throw new AppError(httpStatus.BAD_REQUEST, 'A category cannot be moved under its own sub-category');
  }

  const levelsNeeded = category ? tree.heightOf(category) : 1;
  if (tree.depthOf(parent) + levelsNeeded > MAX_CATEGORY_DEPTH) {
    throw new AppError(
      httpStatus.BAD_REQUEST,
      `Categories can be at most ${MAX_CATEGORY_DEPTH} levels deep (e.g. Men › Clothing › T-shirts)`,
    );
  }
};

const createCategory = async (payload) => {
  await assertValidParent(payload.parent);
  // Duplicate name/slug -> MongoDB unique index throws code 11000 -> our error handler returns 409.
  const category = await Category.create({ ...payload, slug: makeSlug(payload.name) });
  return category.populate('parent', PARENT_FIELDS);
};

// Public list (flat): only categories whose whole branch is active.
//   GET /categories?parent=<id>  or  ?parent=root
const getCategories = async (query) => {
  const filter = {};
  if (query.parent === 'root') filter.parent = null;
  else if (query.parent) filter.parent = query.parent; // invalid id -> CastError -> 400

  const [categories, tree] = await Promise.all([
    Category.find(filter).populate('parent', PARENT_FIELDS).sort({ name: 1 }),
    loadCategoryIndex(),
  ]);
  return categories.filter((c) => tree.isBranchActive(tree.get(c._id)));
};

// Public nested tree for menus: [{ _id, name, slug, image, children: [...] }], sorted by name.
// A hidden category hides everything under it.
const getCategoryTree = async () => {
  const tree = await loadCategoryIndex();
  const byName = (a, b) => a.name.localeCompare(b.name);
  const build = (categories) =>
    categories
      .filter((c) => c.isActive)
      .sort(byName)
      .map((c) => ({ _id: c._id, name: c.name, slug: c.slug, image: c.image ?? null, children: build(tree.childrenOfCategory(c)) }));
  return build(tree.roots());
};

// Admin list: includes inactive ones too, so they can be re-enabled. `depth` helps the admin UI indent them.
const getAllCategoriesForAdmin = async () => {
  const [categories, tree] = await Promise.all([
    Category.find().populate('parent', PARENT_FIELDS).sort({ name: 1 }),
    loadCategoryIndex(),
  ]);
  return categories.map((c) => ({ ...c.toObject(), depth: tree.depthOf(tree.get(c._id)) }));
};

const getCategoryBySlug = async (slug) => {
  const tree = await loadCategoryIndex();
  const found = await Category.findOne({ slug }).populate('parent', PARENT_FIELDS);
  if (!found || !tree.isBranchActive(tree.get(found._id))) {
    throw new AppError(httpStatus.NOT_FOUND, 'Category not found');
  }

  const node = tree.get(found._id);
  return {
    ...found.toObject(),
    // For the "Home › Men › Clothing" line above the page title.
    breadcrumbs: tree.ancestorsOf(node).map(({ _id, name, slug: s }) => ({ _id, name, slug: s })),
    // Handy for the frontend: show sub-categories on the category page.
    children: tree
      .childrenOfCategory(node)
      .filter((c) => c.isActive)
      .sort((a, b) => a.name.localeCompare(b.name))
      .map(({ _id, name, slug: s, image }) => ({ _id, name, slug: s, image: image ?? null })),
  };
};

const updateCategory = async (id, payload) => {
  const update = { ...payload };
  if (payload.name) update.slug = makeSlug(payload.name); // rename -> new slug
  if (payload.parent !== undefined) await assertValidParent(payload.parent, id);

  const category = await Category.findByIdAndUpdate(id, update, {
    returnDocument: 'after',
    runValidators: true,
  }).populate('parent', PARENT_FIELDS);
  if (!category) throw new AppError(httpStatus.NOT_FOUND, 'Category not found');
  return category;
};

// Hard delete, but only when nothing depends on it. Otherwise the admin should
// deactivate it (isActive: false) or move its products/sub-categories first.
const deleteCategory = async (id) => {
  const category = await Category.findById(id);
  if (!category) throw new AppError(httpStatus.NOT_FOUND, 'Category not found');

  const [childCount, productCount] = await Promise.all([
    Category.countDocuments({ parent: id }),
    Product.countDocuments({ category: id }),
  ]);
  if (childCount > 0) {
    throw new AppError(httpStatus.CONFLICT, `Category has ${childCount} sub-categories; move or delete them first`);
  }
  if (productCount > 0) {
    throw new AppError(httpStatus.CONFLICT, `Category has ${productCount} products; move them or deactivate the category instead`);
  }

  await category.deleteOne();
  return null;
};

export const CategoryServices = {
  loadCategoryIndex,
  createCategory,
  getCategories,
  getCategoryTree,
  getAllCategoriesForAdmin,
  getCategoryBySlug,
  updateCategory,
  deleteCategory,
};
