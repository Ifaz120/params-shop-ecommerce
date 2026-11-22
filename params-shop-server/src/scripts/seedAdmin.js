// Creates the first admin account (nobody can register as admin through the API).
// Run once:  npm run seed:admin
import mongoose from 'mongoose';
import { connectDB } from '../config/db.js';
import { User } from '../modules/user/user.model.js';
import { USER_ROLE } from '../modules/user/user.constant.js';

const { ADMIN_NAME = 'Admin', ADMIN_EMAIL, ADMIN_PASSWORD } = process.env;

const seedAdmin = async () => {
  if (!ADMIN_EMAIL || !ADMIN_PASSWORD) {
    throw new Error('Set ADMIN_EMAIL and ADMIN_PASSWORD in .env first');
  }
  await connectDB();

  const existing = await User.findOne({ email: ADMIN_EMAIL.toLowerCase() });
  if (existing) {
    console.log(`ℹ️  ${ADMIN_EMAIL} already exists (role: ${existing.role})`);
  } else {
    await User.create({ name: ADMIN_NAME, email: ADMIN_EMAIL, password: ADMIN_PASSWORD, role: USER_ROLE.admin });
    console.log(`✅ Admin created: ${ADMIN_EMAIL}`);
  }
};

seedAdmin()
  .catch((err) => {
    console.error('❌', err.message);
    process.exitCode = 1;
  })
  .finally(() => mongoose.disconnect());
