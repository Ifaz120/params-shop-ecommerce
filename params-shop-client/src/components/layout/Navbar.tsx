// SERVER component (no 'use client'): it's just links, so it renders to plain HTML
// and ships no JavaScript. Only MobileMenu, ThemeToggle, CartLink and AccountMenu inside it run in the browser.
import Link from 'next/link';
import { Suspense } from 'react';
import { siteConfig } from '@/config/site';
import { getStore } from '@/lib/store';
import CartLink from '@/components/cart/CartLink';
import HideOnAdmin from './HideOnAdmin';
import AccountMenu, { AccountPlaceholder } from './AccountMenu';
import MobileMenu, { MenuPlaceholder } from './MobileMenu';
import StoreMark from './StoreMark';
import ThemeToggle from './ThemeToggle';

// Plain links with a growing underline on hover (.nav-link in globals.css).
const shopLinks = (
  <div className="navbar-center hidden md:flex">
    <ul className="flex items-center gap-7 px-1 text-sm font-medium">
      {siteConfig.mainNav.map((item) => (
        <li key={item.href}>
          <Link href={item.href} className="nav-link text-base-content/80 transition-colors hover:text-base-content">{item.label}</Link>
        </li>
      ))}
    </ul>
  </div>
);

export default async function Navbar() {
  const store = await getStore();
  return (
    <header className="nav-scrolled-line print:hidden sticky top-0 z-30 bg-base-100/75 backdrop-blur-xl backdrop-saturate-150 [@media(prefers-reduced-transparency:reduce)]:bg-base-100">
      <nav className="navbar mx-auto max-w-7xl px-4">
        <div className="navbar-start min-w-0 gap-1 max-md:w-auto max-md:flex-1">
          {/* Inside the admin dashboard the navbar is just logo, theme and account: the dashboard has its own menu,
              so the shop's page links and cart are hidden there (HideOnAdmin; the admin login page keeps them). */}
          <Suspense fallback={<MenuPlaceholder />}>
            <HideOnAdmin>
              <MobileMenu />
            </HideOnAdmin>
          </Suspense>

          <Link href="/" className="min-w-0 py-1.5 font-display text-lg font-bold tracking-tight whitespace-nowrap sm:text-xl">
            <StoreMark name={store.name} logo={store.logo} />
          </Link>
        </div>

        {/* Desktop menu. The faint line under the header appears once you scroll (.nav-scrolled-line in globals.css).
            The fallback is the menu itself, so shop pages never flash without it while the page streams in. */}
        <Suspense fallback={shopLinks}>
          <HideOnAdmin>{shopLinks}</HideOnAdmin>
        </Suspense>
        <div className="navbar-end gap-1 max-md:w-auto">
          <ThemeToggle />
          <Suspense fallback={<CartLink />}>
            <HideOnAdmin>
              <CartLink />
            </HideOnAdmin>
          </Suspense>
          <Suspense fallback={<AccountPlaceholder />}>
            <AccountMenu />
          </Suspense>
        </div>
      </nav>
    </header>
  );
}
