// ROUTE = maps URL + HTTP method -> [middlewares...] -> controller.
import { Router } from 'express';
import auth from '../../middlewares/auth.js';
import validateRequest from '../../middlewares/validateRequest.js';
import { USER_ROLE } from '../user/user.constant.js';
import { ProductValidations } from './product.validation.js';
import { ProductControllers } from './product.controller.js';

const router = Router();
const admin = auth(USER_ROLE.admin);

// --- Public ---
router.get('/', validateRequest(ProductValidations.getProductsSchema), ProductControllers.getProducts);
// "/all" routes must come BEFORE "/:slug", otherwise Express would treat "all" as a slug.
router.get(
  '/all',
  admin,
  validateRequest(ProductValidations.getProductsSchema),
  ProductControllers.getAllProductsForAdmin,
);
router.get(
  '/all/:id',
  admin,
  validateRequest(ProductValidations.getProductByIdSchema),
  ProductControllers.getProductByIdForAdmin,
);
router.get('/:slug', ProductControllers.getProductBySlug);

// --- Admin only: the product itself ---
router.post('/', admin, validateRequest(ProductValidations.createProductSchema), ProductControllers.createProduct);
router.post(
  '/bulk-visibility',
  admin,
  validateRequest(ProductValidations.bulkVisibilitySchema),
  ProductControllers.bulkSetVisibility,
);
router.patch('/:id', admin, validateRequest(ProductValidations.updateProductSchema), ProductControllers.updateProduct);
router.delete('/:id', admin, validateRequest(ProductValidations.deleteProductSchema), ProductControllers.deleteProduct);

// --- Admin only: options and variants ---
router.put(
  '/:id/options',
  admin,
  validateRequest(ProductValidations.replaceOptionsSchema),
  ProductControllers.replaceOptions,
);
router.post('/:id/variants', admin, validateRequest(ProductValidations.addVariantSchema), ProductControllers.addVariant);
router.patch(
  '/:id/variants/:variantId',
  admin,
  validateRequest(ProductValidations.updateVariantSchema),
  ProductControllers.updateVariant,
);
router.delete(
  '/:id/variants/:variantId',
  admin,
  validateRequest(ProductValidations.deleteVariantSchema),
  ProductControllers.deleteVariant,
);

export const ProductRoutes = router;
