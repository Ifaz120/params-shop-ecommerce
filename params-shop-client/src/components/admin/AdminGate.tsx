'use client';
// Shows its children only to a logged-in admin. Everyone else gets a short message instead.
// This is for comfort only: the server checks the admin role on every admin request anyway.
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import type { ReactNode } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import StatusMessage from '@/components/checkout/StatusMessage';

export default function AdminGate({ children }: { children: ReactNode }) {
  const { status, user } = useAuth();
  const pathname = usePathname();

  if (status === 'loading') return <div className="skeleton h-96 rounded-3xl" />;
  if (status === 'guest') {
    return (
      <StatusMessage title="Admin login needed" text="Log in with your admin account to open the dashboard.">
        <Link href={`/admin/login?next=${encodeURIComponent(pathname)}`} className="press btn btn-primary rounded-full">
          Admin login
        </Link>
      </StatusMessage>
    );
  }
  if (user.role !== 'admin') {
    return (
      <StatusMessage title="For shop staff only" text="Your account can’t open the admin dashboard.">
        <Link href="/" className="press btn btn-primary rounded-full">
          Back to the shop
        </Link>
      </StatusMessage>
    );
  }
  return children;
}
