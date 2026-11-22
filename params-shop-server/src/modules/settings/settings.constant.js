// There is exactly ONE store settings record. It is found by this fixed key.
export const SETTINGS_KEY = 'store';

// Fields only admins may see. Everything else is public (the storefront needs it).
export const ADMIN_ONLY_FIELDS = ['lowStockThreshold'];
