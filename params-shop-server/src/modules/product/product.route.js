// ROUTE = maps URL + HTTP method -> [middlewares...] -> controller.
import { Router } from 'express';
import auth from '../../middlewares/auth.js';
import validateRequest from '../../middlewares/validateRequest.js';
import { USER_ROLE } from '../user/user.constant.js';
import { ProductValidations } from './product.validation.js';
import { ProductControllers } from './product.controller.js';

const router = Router();

// --- Public ---
router.get('/', validateRequest(ProductValidations.getProductsSchema), ProductControllers.getProducts);
// "/all" must come BEFORE "/:slug", otherwise Express would treat "all" as a slug.
router.get(
  '/all',
  auth(USER_ROLE.admin),
  validateRequest(ProductValidations.getProductsSchema),
  ProductControllers.getAllProductsForAdmin,
);
router.get('/:slug', ProductControllers.getProductBySlug);

// --- Admin only ---
router.post(
  '/',
  auth(USER_ROLE.admin),
  validateRequest(ProductValidations.createProductSchema),
  ProductControllers.createProduct,
);
router.patch(
  '/:id',
  auth(USER_ROLE.admin),
  validateRequest(ProductValidations.updateProductSchema),
  ProductControllers.updateProduct,
);
router.delete(
  '/:id',
  auth(USER_ROLE.admin),
  validateRequest(ProductValidations.deleteProductSchema),
  ProductControllers.deleteProduct,
);

export const ProductRoutes = router;
