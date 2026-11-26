import { z } from 'zod';

export const googleSignInSchema = z.object({
  body: z.object({
    credential: z.string({ error: 'Google credential is required' }).min(1, 'Google credential is required'),
  }),
});

export const loginSchema = z.object({
  body: z.object({
    email: z.email('Invalid email'),
    password: z.string().min(1, 'Password is required'),
  }),
});

export const changePasswordSchema = z.object({
  body: z.object({
    oldPassword: z.string().min(1),
    newPassword: z.string().min(6),
  }),
});

export const refreshTokenSchema = z.object({
  cookies: z.object({
    refreshToken: z.string({ error: 'Refresh token is required' }),
  }),
});

export const AuthValidations = { googleSignInSchema, loginSchema, changePasswordSchema, refreshTokenSchema };
