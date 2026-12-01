'use client';
// The footer's "Account" links. Client component because they depend on who is signed in.
import Link from 'next/link';
import { useAuth } from '@/components/auth/AuthProvider';

export default function FooterAccount({ linkClass }: { linkClass: string }) {
  const { status } = useAuth();
  // While we still don't know (loading), show the visitor's links.
  const links =
    status === 'authenticated'
      ? [['/account', 'My account'], ['/orders', 'My orders'], ['/cart', 'Cart']]
      : [['/login', 'Sign in'], ['/cart', 'Cart']];

  return links.map(([href, label]) => (
    <Link key={href} href={href} className={linkClass}>
      {label}
    </Link>
  ));
}
