// SERVER component (no 'use client'): it's just links, so it renders to plain HTML
// and ships no JavaScript. Only MobileMenu, ThemeToggle, CartLink and AccountMenu inside it run in the browser.
import Link from 'next/link';
import { Suspense } from 'react';
import { siteConfig } from '@/config/site';
import { getStore } from '@/lib/store';
import CartLink from '@/components/cart/CartLink';
import AccountMenu, { AccountPlaceholder } from './AccountMenu';
import MobileMenu, { MenuPlaceholder } from './MobileMenu';
import StoreMark from './StoreMark';
import ThemeToggle from './ThemeToggle';

export default async function Navbar() {
  const store = await getStore();
  return (
    <header className="nav-scrolled-line print:hidden sticky top-0 z-30 bg-base-100/75 backdrop-blur-xl backdrop-saturate-150 [@media(prefers-reduced-transparency:reduce)]:bg-base-100">
      <nav className="navbar mx-auto max-w-7xl px-4">
        <div className="navbar-start min-w-0 gap-1 max-md:w-auto max-md:flex-1">
          <Suspense fallback={<MenuPlaceholder />}>
            <MobileMenu />
          </Suspense>

          <Link href="/" className="min-w-0 py-1.5 font-display text-lg font-bold tracking-tight whitespace-nowrap sm:text-xl">
            <StoreMark name={store.name} logo={store.logo} />
          </Link>
        </div>

        {/* Desktop menu. The faint line under the header appears once you scroll (.nav-scrolled-line in globals.css). */}
        <div className="navbar-center hidden md:flex">
          {/* Plain links with a growing underline on hover (.nav-link in globals.css). */}
          <ul className="flex items-center gap-7 px-1 text-sm font-medium">
            {siteConfig.mainNav.map((item) => (
              <li key={item.href}>
                <Link href={item.href} className="nav-link text-base-content/80 transition-colors hover:text-base-content">{item.label}</Link>
              </li>
            ))}
          </ul>
        </div>

        <div className="navbar-end gap-1 max-md:w-auto">
          <ThemeToggle />
          <CartLink />
          <Suspense fallback={<AccountPlaceholder />}>
            <AccountMenu />
          </Suspense>
        </div>
      </nav>
    </header>
  );
}
