import { Schema, model } from 'mongoose';
import { SETTINGS_KEY } from './settings.constant.js';

// Store Settings: one admin-editable record that describes THIS shop.
// It lets the same code run a different client's shop with just a different database.
// Every field has a default, so the record can be created automatically on first use.
const storeSettingsSchema = new Schema(
  {
    // Fixed value + unique index = there can never be a second settings record.
    key: { type: String, default: SETTINGS_KEY, unique: true, immutable: true },

    storeName: { type: String, required: true, trim: true, default: 'Params' },
    logo: { type: String, default: null }, // image URL

    contact: {
      phone: { type: String, trim: true, default: null },
      email: { type: String, trim: true, lowercase: true, default: null },
      address: { type: String, trim: true, default: null },
    },

    socialLinks: {
      facebook: { type: String, default: null },
      instagram: { type: String, default: null },
      youtube: { type: String, default: null },
      tiktok: { type: String, default: null },
    },

    currency: {
      code: { type: String, uppercase: true, default: 'BDT' },
      symbol: { type: String, default: '৳' },
    },

    // All money is whole taka (integers).
    shipping: {
      insideDhakaFee: { type: Number, min: 0, default: 70 },
      outsideDhakaFee: { type: Number, min: 0, default: 130 },
      // Orders whose items cost at least this much ship free. null = never free.
      freeShippingThreshold: { type: Number, min: 0, default: null },
    },

    // Order Numbers look like "PS-10001". Changing it only affects NEW orders.
    orderNumberPrefix: { type: String, uppercase: true, trim: true, default: 'PS' },

    // A variant with this much stock or less shows up as "low stock" on the admin dashboard.
    lowStockThreshold: { type: Number, min: 0, default: 5 },
  },
  { timestamps: true },
);

storeSettingsSchema.set('toJSON', {
  transform: (doc, ret) => {
    delete ret.key; // internal detail, never useful to the client
    delete ret.__v;
    return ret;
  },
});

export const StoreSettings = model('StoreSettings', storeSettingsSchema);
