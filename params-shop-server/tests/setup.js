// Runs before each test file (see vitest.config.js -> setupFiles).
// Gives every test file its OWN throwaway MongoDB that lives only in memory,
// so tests never touch a real database and can't affect each other.
import { afterAll, afterEach, beforeAll } from 'vitest';
import mongoose from 'mongoose';
import { MongoMemoryServer } from 'mongodb-memory-server';

let mongo;

beforeAll(async () => {
  mongo = await MongoMemoryServer.create();
  await mongoose.connect(mongo.getUri());
});

// Empty every collection after each test, so each test starts from a clean database.
// (deleteMany keeps the indexes, so "unique email" etc. still work.)
afterEach(async () => {
  const collections = await mongoose.connection.db.collections();
  await Promise.all(collections.map((collection) => collection.deleteMany({})));
});

afterAll(async () => {
  await mongoose.disconnect();
  await mongo?.stop();
});
