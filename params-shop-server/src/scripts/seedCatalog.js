// Fills the database with sample categories + products (development only).
// Run:  npm run seed:catalog
import mongoose from 'mongoose';
import config from '../config/index.js';
import { connectDB } from '../config/db.js';
import { seedCatalog } from './sampleCatalog.js';

const main = async () => {
  if (config.nodeEnv === 'production') {
    throw new Error('Sample data is for development only (NODE_ENV is "production")');
  }
  await connectDB();
  const { categories, products, photos } = await seedCatalog();
  console.log(`✅ Added ${categories} categories and ${products} products; added photos to ${photos} existing ones`);
};

main()
  .catch((err) => {
    console.error('❌', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
