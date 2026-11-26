// SERVER component (no 'use client'): it's just links, so it renders to plain HTML
// and ships no JavaScript. Only ThemeToggle and AccountMenu inside it run in the browser.
import Link from 'next/link';
import { Suspense } from 'react';
import { siteConfig } from '@/config/site';
import { CartIcon, MenuIcon } from '@/components/icons';
import AccountMenu, { AccountPlaceholder } from './AccountMenu';
import ThemeToggle from './ThemeToggle';

export default function Navbar() {
  return (
    <header className="sticky top-0 z-30 bg-base-100/75 backdrop-blur-xl backdrop-saturate-150 [@media(prefers-reduced-transparency:reduce)]:bg-base-100">
      <nav className="navbar mx-auto max-w-7xl px-4">
        <div className="navbar-start gap-1 max-md:w-auto max-md:flex-1">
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

          <Link href="/" className="font-display text-lg font-bold tracking-tight whitespace-nowrap sm:text-xl">
            {siteConfig.name}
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
          {/* The cart count comes in the cart step */}
          <Link href="/cart" className="btn btn-ghost btn-circle" aria-label="Cart">
            <CartIcon />
          </Link>
          <Suspense fallback={<AccountPlaceholder />}>
            <AccountMenu />
          </Suspense>
        </div>
      </nav>
    </header>
  );
}
