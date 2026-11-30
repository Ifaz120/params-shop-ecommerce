import type { OrderStatus, SavedAddress } from './order';

// Mirrors what the API returns for a user (the password is never sent).
export type User = {
  _id: string;
  name: string;
  email: string;
  role: 'customer' | 'admin';
  phone?: string;
  avatar?: string;
};

// GET /users/me also includes the saved delivery addresses.
export type Profile = User & { addresses: SavedAddress[] };

// POST /auth/google and /auth/login
export type AuthResult = { user: User; accessToken: string };

// What admins get (GET /users and /users/<id>).
export type AdminUser = User & { isBlocked: boolean; createdAt: string };

export type AdminUserDetails = AdminUser & {
  addresses: SavedAddress[];
  orderStats: { total: number; delivered: number; deliveredValue: number; cancelled: number; returned: number };
  recentOrders: { _id: string; orderNumber: string; status: OrderStatus; totalPrice: number; createdAt: string }[];
};
