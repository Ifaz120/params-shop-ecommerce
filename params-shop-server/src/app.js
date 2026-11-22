// Builds and configures the Express app (middlewares + routes).
// Kept separate from server.js so the app can be imported in tests without starting a server.
import express from 'express';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import config from './config/index.js';
import router from './routes/index.js';
import notFound from './middlewares/notFound.js';
import globalErrorHandler from './middlewares/globalErrorHandler.js';

const app = express();

// --- Global middlewares (run on every request, in this order) ---
app.use(cors({ origin: config.clientUrl, credentials: true })); // allow the Next.js app to call us (with cookies)
app.use(express.json()); // parse JSON bodies -> req.body
app.use(express.urlencoded({ extended: true })); // parse form bodies
app.use(cookieParser()); // parse cookies -> req.cookies
if (config.nodeEnv === 'development') app.use(morgan('dev')); // log requests in the terminal

// --- Health check ---
app.get('/', (req, res) => {
  res.json({ success: true, message: 'Params Shop API is running 🛒' });
});

// --- All API routes live under /api/v1 ---
app.use('/api/v1', router);

// --- Must be LAST: 404 handler, then the error handler ---
app.use(notFound);
app.use(globalErrorHandler);

export default app;
