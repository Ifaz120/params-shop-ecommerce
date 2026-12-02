'use client';
// Customers sign in with Google only. The first time, this also creates their account.
import { useCallback, useLayoutEffect, useState } from 'react';
import { useToast } from '@/components/ui/Feedback';
import AuthCard from './AuthCard';
import GoogleButton from './GoogleButton';
import { signInProblem, useAuthPage } from './useAuthPage';

const clientId = process.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID;

// Google's in-app browser rule: it refuses sign-in inside these apps' built-in browsers.
const inAppBrowser = () => /FBAN|FBAV|FB_IAB|Instagram|Messenger|Line\//i.test(navigator.userAgent);

export default function CustomerLogin() {
  const { status, signInWithGoogle, loggedOut } = useAuthPage();
  const toast = useToast();
  const [problem, setProblem] = useState('');
  const [busy, setBusy] = useState(false);

  // Next.js keeps a page alive (hidden) after you leave it: start fresh next time.
  useLayoutEffect(
    () => () => {
      setProblem('');
      setBusy(false);
    },
    [],
  );

  const onCredential = useCallback(
    async (credential: string) => {
      setProblem('');
      setBusy(true);
      try {
        const user = await signInWithGoogle(credential);
        toast.success(`Welcome, ${user.name.split(' ')[0]}!`);
      } catch (error) {
        setBusy(false);
        setProblem(signInProblem(error));
        toast.error(signInProblem(error));
      }
    },
    [signInWithGoogle, toast],
  );

  return (
    <AuthCard title="Sign in" lead="Use your Google account to save your cart and track your orders."
      loggedOut={loggedOut} problem={problem}>
      {/* only known in the browser; status is 'loading' while the server renders, so both agree */}
      {status === 'guest' && inAppBrowser() && (
        <p className="mb-4 rounded-2xl bg-base-100 px-4 py-3 text-sm">
          Google sign-in does not work inside this app. Open the menu and choose <b>Open in browser</b>.
        </p>
      )}

      {!clientId ? (
        <p role="alert" className="text-sm text-error">
          Google sign-in is not set up yet.
        </p>
      ) : (
        <>
          {/* kept in place while signing in, so the card doesn't jump */}
          <div className={busy ? 'pointer-events-none opacity-50' : ''}>
            <GoogleButton clientId={clientId} onCredential={onCredential} />
          </div>
          <p role="status" className="mt-3 min-h-6 text-center text-sm text-base-content/70">
            {busy && 'Signing in…'}
          </p>
        </>
      )}
    </AuthCard>
  );
}
