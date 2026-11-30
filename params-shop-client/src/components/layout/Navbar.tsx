// SERVER component (no 'use client'): it's just links, so it renders to plain HTML
// and ships no JavaScript. Only ThemeToggle, CartLink and AccountMenu inside it run in the browser.
import Link from 'next/link';
import { Suspense } from 'react';
import { siteConfig } from '@/config/site';
import { getStore } from '@/lib/store';
import CartLink from '@/components/cart/CartLink';
import { MenuIcon } from '@/components/icons';
import AccountMenu, { AccountPlaceholder } from './AccountMenu';
import StoreMark from './StoreMark';
import ThemeToggle from './ThemeToggle';

export default async function Navbar() {
  const store = await getStore();
  return (
    <header className="sticky top-0 z-30 bg-base-100/75 backdrop-blur-xl backdrop-saturate-150 [@media(prefers-reduced-transparency:reduce)]:bg-base-100">
      <nav className="navbar mx-auto max-w-7xl px-4">
        <div className="navbar-start min-w-0 gap-1 max-md:w-auto max-md:flex-1">
          {/* Mobile menu: daisyUI dropdown works with CSS focus, no JS needed */}
          <div className="dropdown md:hidden">
            <div tabIndex={0} role="button" className="btn btn-ghost btn-circle" aria-label="Open menu">
              <MenuIcon />
            </div>
            <ul tabIndex={0} className="menu dropdown-content z-10 mt-3 w-52 rounded-box bg-base-100 p-2 shadow">
              {siteConfig.mainNav.map((item) => (
                <li key={item.href}>
                  <Link href={item.href}>{item.label}</Link>
                </li>
              ))}
            </ul>
          </div>

          <Link href="/" className="min-w-0 font-display text-lg font-bold tracking-tight whitespace-nowrap sm:text-xl">
            <StoreMark name={store.name} logo={store.logo} />
          </Link>
        </div>

        {/* Desktop menu */}
        <div className="navbar-center hidden md:flex">
          <ul className="menu menu-horizontal gap-1 px-1">
            {siteConfig.mainNav.map((item) => (
              <li key={item.href}>
                <Link href={item.href}>{item.label}</Link>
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
