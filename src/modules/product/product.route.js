// ROUTE = maps URL + HTTP method -> [middlewares...] -> controller.
import { Router } from 'express';

const router = Router();

// Planned endpoints (we'll wire these up together):
//   GET    /                 -> public       list (search, filter, sort, paginate)
//   GET    /:slug            -> public       single product
//   POST   /                 -> auth(admin)  create
//   PATCH  /:id              -> auth(admin)  update
//   DELETE /:id              -> auth(admin)  delete

export const ProductRoutes = router;
