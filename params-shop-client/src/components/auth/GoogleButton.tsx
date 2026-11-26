'use client';
// Google's own "Continue with Google" button (Google Identity Services). Google draws it and runs
// the account chooser; we only receive the `credential`, a token our server then verifies.
import Script from 'next/script';
import { useEffect, useRef, useState } from 'react';

declare global {
  interface Window {
    google?: {
      accounts: {
        id: {
          initialize: (options: { client_id: string; callback: (response: { credential: string }) => void }) => void;
          renderButton: (element: HTMLElement, options: Record<string, string | number>) => void;
        };
      };
    };
  }
}

type Props = { clientId: string; onCredential: (credential: string) => void };

export default function GoogleButton({ clientId, onCredential }: Props) {
  const box = useRef<HTMLDivElement>(null);
  const [ready, setReady] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const element = box.current;
    const google = window.google?.accounts.id;
    if (!ready || !element || !google) return;

    google.initialize({ client_id: clientId, callback: ({ credential }) => onCredential(credential) });

    // Google draws at a fixed pixel size and colour, so draw again when either one changes.
    const draw = () => {
      element.replaceChildren();
      google.renderButton(element, {
        theme: document.documentElement.dataset.theme === 'dark' ? 'filled_black' : 'outline',
        size: 'large',
        shape: 'pill',
        text: 'continue_with',
        width: Math.min(400, element.clientWidth), // 400 is Google's maximum
      });
    };
    draw();
    const theme = new MutationObserver(draw);
    theme.observe(document.documentElement, { attributeFilter: ['data-theme'] });
    window.addEventListener('resize', draw);
    return () => {
      theme.disconnect();
      window.removeEventListener('resize', draw);
    };
  }, [ready, clientId, onCredential]);

  return (
    <>
      <Script src="https://accounts.google.com/gsi/client" strategy="afterInteractive"
        onReady={() => setReady(true)} onError={() => setFailed(true)} />
      {failed ? (
        <p role="alert" className="text-sm text-error">
          Google sign-in could not load. Check your connection or ad blocker, then refresh.
        </p>
      ) : (
        // color-scheme: light stops a white box appearing around Google's frame in dark mode
        <div ref={box} className="flex min-h-11 w-full justify-center [color-scheme:light]">
          {!ready && <div className="skeleton h-11 w-full rounded-full" />}
        </div>
      )}
    </>
  );
}
