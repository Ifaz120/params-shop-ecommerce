// ROUTE = maps URL + HTTP method -> [middlewares...] -> controller.
import { Router } from 'express';

const router = Router();

// Planned endpoints (we'll wire these up together):
//   GET    /                 -> public       list categories
//   GET    /:slug            -> public       single category
//   POST   /                 -> auth(admin)  create
//   PATCH  /:id              -> auth(admin)  update
//   DELETE /:id              -> auth(admin)  delete

export const CategoryRoutes = router;
