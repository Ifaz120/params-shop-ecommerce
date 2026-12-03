'use client';
// The right end of the navbar: "Sign in" for visitors, your name and a small menu once logged in.
import Link from 'next/link';
import { usePathname, useRouter, useSearchParams } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { useToast } from '@/components/ui/Feedback';
import { UserIcon } from '@/components/icons';
import { loginHref, safeNext } from '@/lib/redirect';
import { ChevronDown } from 'lucide-react';

export default function AccountMenu() {
  const { status, user, logOut } = useAuth();
  const pathname = usePathname();
  const search = useSearchParams().toString();
  const router = useRouter();
  const toast = useToast();

  // Which page the menu was opened on: moving to another page closes it by itself.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const [problem, setProblem] = useState('');
  const box = useRef<HTMLDivElement>(null);
  const open = openOn === pathname;

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpenOn(null);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpenOn(null);
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useLayoutEffect(() => () => setOpenOn(null), []);

  if (status === 'loading') return <AccountPlaceholder />;

  if (status === 'guest') {
    // On the login pages keep the ?next= that is already there.
    const here = pathname === '/login' || pathname === '/admin/login'
      ? safeNext(new URLSearchParams(search).get('next'))
      : safeNext(search ? `${pathname}?${search}` : pathname);
    return (
      <Link href={loginHref(here)} className="press btn btn-ghost btn-sm gap-2 max-sm:h-10 max-sm:min-w-10">
        <UserIcon />
        <span className="hidden sm:inline">Sign in</span>
      </Link>
    );
  }

  const onLogOut = async () => {
    setProblem('');
    try {
      await logOut();
      setOpenOn(null);
      toast.success('You have been logged out.');
      router.push('/login?loggedOut=1');
    } catch {
      setProblem('Could not log out. Please try again.');
      toast.error('Could not log out. Please try again.');
    }
  };

  return (
    <div ref={box} className="relative">
      <button type="button" onClick={() => setOpenOn(open ? null : pathname)} aria-expanded={open}
        aria-label="Account menu" className="press btn btn-ghost btn-sm gap-1.5 max-sm:h-10">
        <UserIcon />
        <span className="hidden max-w-28 truncate sm:inline">{user.name.split(' ')[0]}</span>
        <ChevronDown aria-hidden="true" className={`size-4 transition-transform duration-200 ${open ? 'rotate-180' : ''}`} />
      </button>
      {open && (
        <div className="swap-in absolute top-11 right-0 z-10 w-60 max-w-[calc(100vw-2rem)] origin-top-right rounded-2xl border border-base-300 bg-base-200 p-2 shadow-lg">
          <div className="mb-1 border-b border-base-300 px-3 py-2 break-words">
            <p className="font-semibold">{user.name}</p>
            <p className="text-sm break-all text-base-content/70">{user.email}</p>
          </div>
          {user.role === 'admin' && (
            <Link href="/admin" onClick={() => setOpenOn(null)} className="press btn btn-ghost btn-sm tap w-full justify-start">
              Admin dashboard
            </Link>
          )}
          <Link href="/account" onClick={() => setOpenOn(null)} className="press btn btn-ghost btn-sm tap w-full justify-start">
            My account
          </Link>
          <Link href="/orders" onClick={() => setOpenOn(null)} className="press btn btn-ghost btn-sm tap w-full justify-start">
            My orders
          </Link>
          <button type="button" onClick={onLogOut} className="press btn btn-ghost btn-sm tap w-full justify-start">
            Log out
          </button>
          {problem && <p className="px-3 py-1 text-sm text-error">{problem}</p>}
        </div>
      )}
    </div>
  );
}

// Holds the space while we check, so the navbar doesn't jump.
export const AccountPlaceholder = () => <div className="skeleton h-8 w-10 rounded-full sm:w-20" aria-hidden="true" />;
