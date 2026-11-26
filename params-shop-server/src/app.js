// Builds and configures the Express app (middlewares + routes).
// Kept separate from server.js so the app can be imported in tests without starting a server.
import express from 'express';
import mongoose from 'mongoose';
import cors from 'cors';
import cookieParser from 'cookie-parser';
import morgan from 'morgan';
import config from './config/index.js';
import router from './routes/index.js';
import notFound from './middlewares/notFound.js';
import globalErrorHandler from './middlewares/globalErrorHandler.js';

const app = express();

if (config.trustProxy) app.set('trust proxy', config.trustProxy); // trust X-Forwarded-* from the host's proxy

// --- Global middlewares (run on every request, in this order) ---
app.use(cors({ origin: config.clientUrl, credentials: true })); // allow the Next.js app to call us (with cookies)
app.use(express.json()); // parse JSON bodies -> req.body
app.use(express.urlencoded({ extended: true })); // parse form bodies
app.use(cookieParser()); // parse cookies -> req.cookies
if (config.nodeEnv === 'development') app.use(morgan('dev')); // log requests in the terminal

// --- Health checks ---
app.get('/', (req, res) => {
  res.json({ success: true, message: 'Params Shop API is running 🛒' });
});

// For the host's uptime/health probe (Render, Docker...). 503 when the database is not connected,
// so the host can restart us or stop routing traffic to us.
app.get('/health', (req, res) => {
  const dbUp = mongoose.connection.readyState === 1;
  res.status(dbUp ? 200 : 503).json({
    success: dbUp,
    status: dbUp ? 'ok' : 'unavailable',
    database: dbUp ? 'connected' : 'disconnected',
    uptime: Math.round(process.uptime()),
  });
});

// --- All API routes live under /api/v1 ---
app.use('/api/v1', router);

// --- Must be LAST: 404 handler, then the error handler ---
app.use(notFound);
app.use(globalErrorHandler);

export default app;
