'use client';
// Loads something that belongs to the signed-in user (needs the access token, so it runs in the browser).
// The answer is tied to the user who asked, so one person's orders never show for the next.
// It loads again each time the page is shown: an order's status changes while you are away.
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { ApiError } from '@/lib/api';
import { authFetch } from '@/lib/session';
import type { PaginationMeta } from '@/types/api';

export type Loaded<T> = { data: T; meta?: PaginationMeta } | 'missing' | 'failed' | null; // null = loading

export function useMyData<T>(path: string | null) {
  const { status, user } = useAuth();
  const userId = user?._id;
  const [result, setResult] = useState<{ key: string; value: Exclude<Loaded<T>, null> } | null>(null);
  const key = `${userId}:${path}`;

  const load = useCallback(() => {
    if (!userId || !path) return;
    authFetch<T>(path).then(
      ({ data, meta }) => setResult({ key, value: { data, meta } }),
      (error) => {
        const missing = error instanceof ApiError && (error.status === 404 || error.status === 400);
        setResult({ key, value: missing ? 'missing' : 'failed' });
      },
    );
  }, [userId, path, key]);

  useEffect(load, [load]);

  const value: Loaded<T> = !path ? 'missing' : result?.key === key ? result.value : null;
  // replace() lets a page show a newer copy it got another way (e.g. the answer to "cancel").
  const replace = (data: T) => setResult({ key, value: { data } });
  return { status, value, reload: load, replace };
}
