'use client';
// The admin section's own menu. Each later admin step adds its page here.
import Link from 'next/link';
import { usePathname } from 'next/navigation';

const LINKS = [
  { href: '/admin', label: 'Overview' },
  { href: '/admin/orders', label: 'Orders' },
  { href: '/admin/products', label: 'Products' },
  { href: '/admin/categories', label: 'Categories' },
  { href: '/admin/customers', label: 'Customers' },
  { href: '/admin/settings', label: 'Settings' },
];

export default function AdminNav() {
  const pathname = usePathname();
  return (
    <nav aria-label="Admin" className="mb-6 flex flex-wrap items-center gap-2">
      <span className="mr-2 text-sm font-semibold tracking-wide text-base-content/60 uppercase">Admin</span>
      {LINKS.map(({ href, label }) => (
        <Link key={href} href={href} aria-current={pathname === href || (href !== '/admin' && pathname.startsWith(`${href}/`)) ? 'page' : undefined}
          className="press btn btn-sm rounded-full border-0 bg-base-200 aria-[current=page]:bg-primary aria-[current=page]:text-primary-content">
          {label}
        </Link>
      ))}
    </nav>
  );
}
