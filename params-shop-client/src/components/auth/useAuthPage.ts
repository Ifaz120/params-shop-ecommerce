'use client';
// What both login pages share: once you are signed in, go back to where you came from (?next=).
// It also covers opening a login page while already signed in.
// `fallback` = where to go when there is no ?next= (home for customers, the dashboard for admins).
import { useRouter, useSearchParams } from 'next/navigation';
import { useEffect } from 'react';
import { ApiError } from '@/lib/api';
import { safeNext } from '@/lib/redirect';
import { useAuth } from './AuthProvider';

export function useAuthPage(fallback = '/') {
  const auth = useAuth();
  const router = useRouter();
  const params = useSearchParams();
  const next = params.get('next') ? safeNext(params.get('next')) : fallback;

  // `replace` keeps the login page out of the Back button's history.
  useEffect(() => {
    if (auth.status === 'authenticated') router.replace(next);
  }, [auth.status, next, router]);

  return { ...auth, loggedOut: Boolean(params.get('loggedOut')) };
}

// What to tell the user when signing in failed.
export const signInProblem = (error: unknown) =>
  !(error instanceof ApiError) || error.status === 0 || error.status >= 500
    ? 'Cannot reach the server. Please try again.'
    : error.message; // wrong password, blocked account, ...
