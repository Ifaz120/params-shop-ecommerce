// ROUTE = maps URL + HTTP method -> [middlewares...] -> controller.
import { Router } from 'express';

const router = Router();

// Planned endpoints (we'll wire these up together):
//   GET    /me               -> auth()       my profile
//   PATCH  /me               -> auth()       update my profile
//   POST   /me/addresses     -> auth()       add address
//   DELETE /me/addresses/:id -> auth()       remove address
//   GET    /                 -> auth(admin)  list users
//   PATCH  /:id              -> auth(admin)  change role / block

export const UserRoutes = router;
