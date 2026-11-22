// ROUTE = maps URL + HTTP method -> [middlewares...] -> controller.
import { Router } from 'express';

const router = Router();

// Planned endpoints (we'll wire these up together):
//   POST   /initiate         -> auth()  start payment for an order
//   POST   /webhook          -> public  gateway confirms payment (verified by signature)
//   GET    /my-payments      -> auth()  my payment history

export const PaymentRoutes = router;
