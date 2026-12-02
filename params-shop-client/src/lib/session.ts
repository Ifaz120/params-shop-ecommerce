// The login session, in the browser only. Two tokens (see the backend's auth module):
//  - access token: kept in the variable below (memory), sent with each protected request.
//    It is never put in localStorage, where any injected script could read it.
//  - refresh token: an httpOnly cookie JavaScript cannot read. The browser sends it by itself,
//    and we use it only to get a new access token (after a page reload, or when one expires).
//
// No React here: AuthProvider turns this into state the components can use.
import type { AuthResult } from '../types/user';
import { ApiError, apiFetch } from './api';

let accessToken: string | null = null;
let refreshing: Promise<string | null> | null = null;
let generation = 0; // goes up on every login / logout, so a late answer cannot undo it
let sessionEnded = () => {};

export const onSessionEnd = (listener: () => void) => {
  sessionEnded = listener;
};

// A new access token, or null if there is no valid session.
// Server trouble is thrown instead: it does not mean the user is logged out.
// Several requests asking at once share one call.
const refresh = () => {
  if (refreshing) return refreshing;
  const startedIn = generation;
  const request: Promise<string | null> = apiFetch<{ accessToken: string }>('/auth/refresh-token', { method: 'POST' })
    .then(({ data }) => {
      if (startedIn !== generation) return accessToken; // logged in or out meanwhile
      return (accessToken = data.accessToken);
    })
    .catch((error) => {
      if (startedIn !== generation) return accessToken;
      if (!(error instanceof ApiError) || error.status === 0 || error.status >= 500) throw error;
      accessToken = null; // no cookie, expired, blocked or deleted
      sessionEnded();
      return null;
    })
    .finally(() => {
      if (refreshing === request) refreshing = null;
    });
  return (refreshing = request);
};

const requireToken = async () => {
  const token = await refresh();
  if (!token) throw new ApiError(401, 'Please log in');
  return token;
};

// apiFetch for protected endpoints. An expired access token is renewed and the request
// repeated once, so the user never notices.
export async function authFetch<T>(path: string, options: Parameters<typeof apiFetch>[1] = {}) {
  const token = accessToken ?? (await requireToken());
  try {
    return await apiFetch<T>(path, { ...options, token });
  } catch (error) {
    if (!(error instanceof ApiError) || error.status !== 401) throw error;
    return apiFetch<T>(path, { ...options, token: await requireToken() });
  }
}

const startSession = async (path: string, body: object) => {
  const { data } = await apiFetch<AuthResult>(path, { method: 'POST', body });
  generation += 1;
  refreshing = null;
  accessToken = data.accessToken;
  return data.user;
};

// Customers: `credential` is the token the Google button hands us; the server verifies it.
export const signInWithGoogle = (credential: string) => startSession('/auth/google', { credential });

// Admins only.
export const logIn = (email: string, password: string) => startSession('/auth/login', { email, password });

// Only the server can delete the cookie, so if this request fails we are still logged in.
export const logOut = async () => {
  await apiFetch('/auth/logout', { method: 'POST' });
  generation += 1;
  refreshing = null;
  accessToken = null;
};

// Admins only. The server answers with a NEW access token and cookie (every older token stops working),
// so we keep the new one: otherwise this browser would be logged out by its own password change.
export const changePassword = async (oldPassword: string, newPassword: string) => {
  const { data } = await authFetch<{ accessToken: string }>('/auth/change-password', {
    method: 'PATCH',
    body: { oldPassword, newPassword },
  });
  generation += 1;
  refreshing = null;
  accessToken = data.accessToken;
};
