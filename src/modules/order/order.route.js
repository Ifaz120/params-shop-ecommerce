// ROUTE = maps URL + HTTP method -> [middlewares...] -> controller.
import { Router } from 'express';

const router = Router();

// Planned endpoints (we'll wire these up together):
//   POST   /                 -> auth()       place order from cart
//   GET    /my-orders        -> auth()       my orders
//   GET    /:id              -> auth()       single order (owner or admin)
//   PATCH  /:id/cancel       -> auth()       cancel (only if pending)
//   GET    /                 -> auth(admin)  all orders
//   PATCH  /:id/status       -> auth(admin)  update status

export const OrderRoutes = router;
