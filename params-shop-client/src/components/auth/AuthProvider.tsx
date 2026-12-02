'use client';
// Who is logged in, for any component: const { status, user } = useAuth();
// Wraps the whole app in layout.tsx, so it survives moving between pages.
import { createContext, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useToast } from '@/components/ui/Feedback';
import * as session from '@/lib/session';
import type { User } from '@/types/user';

type AuthState =
  | { status: 'loading'; user: null } // still checking the cookie
  | { status: 'guest'; user: null }
  | { status: 'authenticated'; user: User };

type Auth = AuthState & {
  signInWithGoogle: (credential: string) => Promise<User>; // customers
  logIn: (email: string, password: string) => Promise<User>; // admins
  logOut: () => Promise<void>;
  updateUser: (user: User) => void; // after editing the profile, so the navbar shows the new name
};

const AuthContext = createContext<Auth | null>(null);

const guest: AuthState = { status: 'guest', user: null };
const signedIn = (user: User): AuthState => ({ status: 'authenticated', user });

export default function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: 'loading', user: null });
  const toast = useToast();
  const wasSignedIn = useRef(false);
  useEffect(() => {
    wasSignedIn.current = state.status === 'authenticated';
  }, [state.status]);

  // On the first load the access token is gone (it only lived in memory), so ask who we are:
  // this renews the token from the cookie first.
  useEffect(() => {
    session.onSessionEnd(() => {
      // the session ended by itself (expired, or the account was blocked), not because of Log out
      if (wasSignedIn.current) toast.info('Your session ended. Please sign in again.', { duration: 8000 });
      setState(guest);
    });
    session
      .authFetch<User>('/users/me')
      .then(({ data }) => setState((now) => (now.status === 'loading' ? signedIn(data) : now)))
      .catch(() => setState((now) => (now.status === 'loading' ? guest : now)));
  }, [toast]);

  const actions = useMemo(
    () => ({
      signInWithGoogle: async (credential: string) => {
        const user = await session.signInWithGoogle(credential);
        setState(signedIn(user));
        return user;
      },
      logIn: async (email: string, password: string) => {
        const user = await session.logIn(email, password);
        setState(signedIn(user));
        return user;
      },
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
