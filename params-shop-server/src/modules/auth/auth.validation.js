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
  body: z
    .object({
      oldPassword: z.string().min(1),
      // Only admins have a password, so it must be strong. Max 72: bcrypt ignores everything after 72 bytes.
      newPassword: z.string().min(10, { error: 'New password must be at least 10 characters' }).max(72),
    })
    .refine((body) => body.newPassword !== body.oldPassword, {
      error: 'New password must be different from the old one',
      path: ['newPassword'],
    }),
});

export const refreshTokenSchema = z.object({
  cookies: z.object({
    refreshToken: z.string({ error: 'Refresh token is required' }),
  }),
});

export const AuthValidations = { googleSignInSchema, loginSchema, changePasswordSchema, refreshTokenSchema };
