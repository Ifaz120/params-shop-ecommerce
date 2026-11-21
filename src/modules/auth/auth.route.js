// ROUTE = maps URL + HTTP method -> [middlewares...] -> controller.
import { Router } from 'express';

const router = Router();

// Planned endpoints (we'll wire these up together):
//   POST  /register          -> create account
//   POST  /login             -> returns accessToken, sets refreshToken cookie
//   POST  /refresh-token     -> new accessToken from refreshToken cookie
//   POST  /logout            -> clear refreshToken cookie
//   PATCH /change-password   -> auth()

export const AuthRoutes = router;
