// SERVICE = business logic + database work. Knows nothing about req/res.
import { status as httpStatus } from 'http-status';
import AppError from '../../errors/AppError.js';
import slugify from '../../utils/slugify.js';
import { Product } from '../product/product.model.js';
import { Category } from './category.model.js';
import { RESERVED_CATEGORY_SLUGS } from './category.constant.js';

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

// Makes sure the chosen parent exists, and that we're not creating a loop
// like  Shoes -> Running -> Shoes  (which would break any category tree on the frontend).
const assertValidParent = async (parentId, categoryId = null) => {
  if (!parentId) return; // null/undefined = top-level, always fine

  if (categoryId && parentId === categoryId.toString()) {
    throw new AppError(httpStatus.BAD_REQUEST, 'A category cannot be its own parent');
  }

  // Walk UP from the new parent to the root. If we meet the category we're editing,
  // then the new parent is one of its descendants -> loop.
  let current = await Category.findById(parentId).select('parent');
  if (!current) throw new AppError(httpStatus.NOT_FOUND, 'Parent category not found');

  while (current?.parent) {
    if (categoryId && current.parent.toString() === categoryId.toString()) {
      throw new AppError(httpStatus.BAD_REQUEST, 'A category cannot be moved under its own sub-category');
    }
    current = await Category.findById(current.parent).select('parent');
  }
};

const createCategory = async (payload) => {
  await assertValidParent(payload.parent);
  // Duplicate name/slug -> MongoDB unique index throws code 11000 -> our error handler returns 409.
  return Category.create({ ...payload, slug: makeSlug(payload.name) });
};

// Public list: only active categories.  GET /categories?parent=<id>  or  ?parent=root
const getCategories = async (query) => {
  const filter = { isActive: true };
  if (query.parent === 'root') filter.parent = null;
  else if (query.parent) filter.parent = query.parent; // invalid id -> CastError -> 400

  return Category.find(filter).populate('parent', PARENT_FIELDS).sort({ name: 1 });
};

// Admin list: includes inactive ones too, so they can be re-enabled.
const getAllCategoriesForAdmin = async () =>
  Category.find().populate('parent', PARENT_FIELDS).sort({ name: 1 });

const getCategoryBySlug = async (slug) => {
  const category = await Category.findOne({ slug, isActive: true }).populate('parent', PARENT_FIELDS);
  if (!category) throw new AppError(httpStatus.NOT_FOUND, 'Category not found');

  // Handy for the frontend: show sub-categories on the category page.
  const children = await Category.find({ parent: category._id, isActive: true })
    .select('name slug image')
    .sort({ name: 1 });

  return { ...category.toObject(), children };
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
  createCategory,
  getCategories,
  getAllCategoriesForAdmin,
  getCategoryBySlug,
  updateCategory,
  deleteCategory,
};
