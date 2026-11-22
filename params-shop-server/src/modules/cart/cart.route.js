// ROUTE = maps URL + HTTP method -> [middlewares...] -> controller.
import { Router } from 'express';
import auth from '../../middlewares/auth.js';
import validateRequest from '../../middlewares/validateRequest.js';
import { CartValidations } from './cart.validation.js';
import { CartControllers } from './cart.controller.js';

const router = Router();

// Every cart route needs a logged-in user, so apply auth() once for the whole router
// instead of repeating it on each line. The cart always belongs to req.user —
// there is no :userId in the URL, so nobody can touch someone else's cart.
router.use(auth());

router.get('/', CartControllers.getCart);
router.delete('/', CartControllers.clearCart);
router.post('/items', validateRequest(CartValidations.addToCartSchema), CartControllers.addItem);
router.patch(
  '/items/:productId',
  validateRequest(CartValidations.updateCartItemSchema),
  CartControllers.updateItemQuantity,
);
router.delete(
  '/items/:productId',
  validateRequest(CartValidations.removeCartItemSchema),
  CartControllers.removeItem,
);

export const CartRoutes = router;
