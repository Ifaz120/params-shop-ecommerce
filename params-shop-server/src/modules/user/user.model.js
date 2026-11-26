import { Schema, model } from 'mongoose';
import bcrypt from 'bcryptjs';
import config from '../../config/index.js';
import { USER_ROLE, USER_ROLES } from './user.constant.js';
import { deliveryAddressFields } from '../../utils/deliveryAddress.js';

// A user can save several delivery addresses (embedded: they only make sense inside the user).
// Same fields as an order's delivery address, so a saved one can go straight to checkout.
const addressSchema = new Schema(
  {
    ...deliveryAddressFields,
    isDefault: { type: Boolean, default: false },
  },
  { _id: true },
);

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    // Only admins have a password. Customers sign in with Google and have a googleId instead.
    password: { type: String, select: false }, // never returned unless asked for
    googleId: { type: String, unique: true, sparse: true }, // Google's permanent id for the account ("sub")
    role: { type: String, enum: USER_ROLES, default: USER_ROLE.customer },
    phone: { type: String, trim: true },
    avatar: { type: String },
    addresses: { type: [addressSchema], default: [] },
    passwordChangedAt: { type: Date },
    isBlocked: { type: Boolean, default: false },
    isDeleted: { type: Boolean, default: false }, // soft delete
  },
  { timestamps: true }, // adds createdAt / updatedAt
);

// Hash the password before saving (only when it was set or changed).
userSchema.pre('save', async function () {
  if (!this.isModified('password') || !this.password) return;
  this.password = await bcrypt.hash(this.password, config.bcryptSaltRounds);
});

// Instance method: await user.isPasswordMatched('plain-text')
userSchema.methods.isPasswordMatched = async function (plainPassword) {
  return Boolean(this.password) && bcrypt.compare(plainPassword, this.password);
};

// Strip sensitive fields whenever a user is sent as JSON.
userSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.password;
    delete ret.googleId;
    delete ret.__v;
    return ret;
  },
});

export const User = model('User', userSchema);
