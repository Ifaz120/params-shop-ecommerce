'use client';
// The shop footer has no place inside the admin dashboard (which has its own bottom bar on phones).
import { usePathname } from 'next/navigation';

export default function HideOnAdmin({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const inDashboard = (pathname === '/admin' || pathname.startsWith('/admin/')) && pathname !== '/admin/login';
  return inDashboard ? null : children;
}
