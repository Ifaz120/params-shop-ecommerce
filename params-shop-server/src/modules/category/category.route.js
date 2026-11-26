// ROUTE = maps URL + HTTP method -> [middlewares...] -> controller.
import { Router } from 'express';
import auth from '../../middlewares/auth.js';
import validateRequest from '../../middlewares/validateRequest.js';
import { USER_ROLE } from '../user/user.constant.js';
import { CategoryValidations } from './category.validation.js';
import { CategoryControllers } from './category.controller.js';

const router = Router();

// --- Public ---
router.get('/', CategoryControllers.getCategories);
// "/tree" and "/all" must come BEFORE "/:slug", otherwise Express would treat them as slugs.
router.get('/tree', CategoryControllers.getCategoryTree);
router.get('/all', auth(USER_ROLE.admin), CategoryControllers.getAllCategoriesForAdmin);
router.get('/:slug', CategoryControllers.getCategoryBySlug);

// --- Admin only ---
router.post(
  '/',
  auth(USER_ROLE.admin),
  validateRequest(CategoryValidations.createCategorySchema),
  CategoryControllers.createCategory,
);
router.patch(
  '/:id',
  auth(USER_ROLE.admin),
  validateRequest(CategoryValidations.updateCategorySchema),
  CategoryControllers.updateCategory,
);
router.delete(
  '/:id',
  auth(USER_ROLE.admin),
  validateRequest(CategoryValidations.deleteCategorySchema),
  CategoryControllers.deleteCategory,
);

export const CategoryRoutes = router;
