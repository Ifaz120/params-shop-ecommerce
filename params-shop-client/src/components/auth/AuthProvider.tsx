'use client';
// Who is logged in, for any component: const { status, user } = useAuth();
// Wraps the whole app in layout.tsx, so it survives moving between pages.
import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import * as session from '@/lib/session';
import type { User } from '@/types/user';

type AuthState =
  | { status: 'loading'; user: null } // still checking the cookie
  | { status: 'guest'; user: null }
  | { status: 'authenticated'; user: User };

type Auth = AuthState & {
  signInWithGoogle: (credential: string) => Promise<void>; // customers
  logIn: (email: string, password: string) => Promise<void>; // admins
  logOut: () => Promise<void>;
  updateUser: (user: User) => void; // after editing the profile, so the navbar shows the new name
};

const AuthContext = createContext<Auth | null>(null);

const guest: AuthState = { status: 'guest', user: null };
const signedIn = (user: User): AuthState => ({ status: 'authenticated', user });

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading', user: null });

  // On the first load the access token is gone (it only lived in memory), so ask who we are:
  // this renews the token from the cookie first.
  useEffect(() => {
    session.onSessionEnd(() => setState(guest));
    session
      .authFetch<User>('/users/me')
      .then(({ data }) => setState((now) => (now.status === 'loading' ? signedIn(data) : now)))
      .catch(() => setState((now) => (now.status === 'loading' ? guest : now)));
  }, []);

  const actions = useMemo(
    () => ({
      signInWithGoogle: async (credential: string) => setState(signedIn(await session.signInWithGoogle(credential))),
      logIn: async (email: string, password: string) => setState(signedIn(await session.logIn(email, password))),
      logOut: async () => {
        await session.logOut();
        setState(guest);
      },
      updateUser: (user: User) => setState((now) => (now.status === 'authenticated' ? signedIn(user) : now)),
    }),
    [],
  );

  const value = useMemo(() => ({ ...state, ...actions }), [state, actions]);
  return <AuthContext value={value}>{children}</AuthContext>;
}

export function useAuth() {
  const auth = useContext(AuthContext);
  if (!auth) throw new Error('useAuth must be used inside <AuthProvider>');
  return auth;
}
