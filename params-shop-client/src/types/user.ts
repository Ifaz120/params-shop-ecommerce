// Mirrors what the API returns for a user (the password is never sent).
export type User = {
  _id: string;
  name: string;
  email: string;
  role: 'customer' | 'admin';
  phone?: string;
  avatar?: string;
};

// POST /auth/login and /auth/register
export type AuthResult = { user: User; accessToken: string };
