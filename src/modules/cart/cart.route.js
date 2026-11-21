// ROUTE = maps URL + HTTP method -> [middlewares...] -> controller.
import { Router } from 'express';

const router = Router();

// Planned endpoints (we'll wire these up together):
//   GET    /                 -> auth()  my cart
//   POST   /items            -> auth()  add item
//   PATCH  /items/:productId -> auth()  change quantity
//   DELETE /items/:productId -> auth()  remove item
//   DELETE /                 -> auth()  clear cart

export const CartRoutes = router;
