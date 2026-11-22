import { Schema, model } from 'mongoose';
import bcrypt from 'bcryptjs';
import config from '../../config/index.js';
import { USER_ROLE, USER_ROLES } from './user.constant.js';

// A user can save several shipping addresses (embedded: they only make sense inside the user).
const addressSchema = new Schema(
  {
    fullName: { type: String, required: true, trim: true },
    phone: { type: String, required: true, trim: true },
    addressLine: { type: String, required: true, trim: true },
    city: { type: String, required: true, trim: true },
    postalCode: { type: String, trim: true },
    country: { type: String, required: true, trim: true },
    isDefault: { type: Boolean, default: false },
  },
  { _id: true },
);

const userSchema = new Schema(
  {
    name: { type: String, required: true, trim: true },
    email: { type: String, required: true, unique: true, lowercase: true, trim: true },
    password: { type: String, required: true, select: false }, // never returned unless asked for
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
  if (!this.isModified('password')) return;
  this.password = await bcrypt.hash(this.password, config.bcryptSaltRounds);
});

// Instance method: await user.isPasswordMatched('plain-text')
userSchema.methods.isPasswordMatched = function (plainPassword) {
  return bcrypt.compare(plainPassword, this.password);
};

// Strip sensitive fields whenever a user is sent as JSON.
userSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.password;
    delete ret.__v;
    return ret;
  },
});

export const User = model('User', userSchema);
