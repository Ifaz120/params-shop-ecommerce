// SERVICE = business logic + database work. Knows nothing about req/res.
import toDotPaths from '../../utils/toDotPaths.js';
import { StoreSettings } from './settings.model.js';
import { ADMIN_ONLY_FIELDS, SETTINGS_KEY } from './settings.constant.js';

// Returns THE settings record, creating it with defaults the first time.
// It only writes when the record is missing: reading must not change `updatedAt`.
// "upsert" = update if it exists, insert if it doesn't, in ONE atomic database call,
// so two requests arriving at once on a fresh database still end up with a single record
// (the unique index on `key` guarantees it).
// Other modules (Order: shipping fees, Order Number prefix; dashboard: low stock) call this.
const getSettings = async () =>
  (await StoreSettings.findOne({ key: SETTINGS_KEY })) ??
  StoreSettings.findOneAndUpdate(
    { key: SETTINGS_KEY },
    { $setOnInsert: { key: SETTINGS_KEY } },
    { upsert: true, returnDocument: 'after', setDefaultsOnInsert: true },
  );

// What anyone (the storefront) may see.
const getPublicSettings = async () => {
  const settings = (await getSettings()).toJSON();
  ADMIN_ONLY_FIELDS.forEach((field) => delete settings[field]);
  return settings;
};

// Partial update: only the fields that were sent change, including nested ones.
const updateSettings = (payload) =>
  StoreSettings.findOneAndUpdate(
    { key: SETTINGS_KEY },
    { $set: toDotPaths(payload) },
    { upsert: true, returnDocument: 'after', runValidators: true, setDefaultsOnInsert: true },
  );

export const SettingsServices = { getSettings, getPublicSettings, updateSettings };
