export const USER_ROLE = {
  customer: 'customer',
  admin: 'admin',
};

export const USER_ROLES = Object.values(USER_ROLE);

// How many delivery addresses one user can save (keeps the embedded array small).
export const MAX_SAVED_ADDRESSES = 10;

// How many of a customer’s orders GET /users/:id lists.
export const RECENT_ORDERS = 10;
