// Entry point: connect to the database, THEN start listening for HTTP requests.
import app from './app.js';
import config from './config/index.js';
import { connectDB } from './config/db.js';
import { startOrderExpiryJob } from './modules/order/order.jobs.js';

let server;

const main = async () => {
  try {
    await connectDB();
    server = app.listen(config.port, () => {
      console.log(`🚀 Server running on http://localhost:${config.port}`);
    });
    startOrderExpiryJob();
  } catch (error) {
    console.error('❌ Failed to start server:', error);
    process.exit(1);
  }
};

main();

// A promise rejected somewhere and nobody caught it -> close gracefully.
process.on('unhandledRejection', (error) => {
  console.error('😈 Unhandled rejection, shutting down...', error);
  if (server) server.close(() => process.exit(1));
  else process.exit(1);
});

// A synchronous error escaped everything -> the process is in an unknown state.
process.on('uncaughtException', (error) => {
  console.error('😈 Uncaught exception, shutting down...', error);
  process.exit(1);
});
