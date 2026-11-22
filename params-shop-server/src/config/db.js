// Opens the MongoDB connection through Mongoose.
import mongoose from 'mongoose';
import config from './index.js';

export const connectDB = async () => {
  if (!config.databaseUrl) {
    throw new Error('DATABASE_URL is not set in .env');
  }
  await mongoose.connect(config.databaseUrl);
  console.log(`✅ MongoDB connected: ${mongoose.connection.host}`);
};
