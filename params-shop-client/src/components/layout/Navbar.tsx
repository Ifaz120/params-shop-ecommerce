// SERVER component (no 'use client'): it's just links, so it renders to plain HTML
// and ships no JavaScript. Only the small ThemeToggle inside it runs in the browser.
import Link from 'next/link';
import { siteConfig } from '@/config/site';
import { CartIcon, MenuIcon, UserIcon } from '@/components/icons';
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
          {/* Cart count + logged-in user menu come in the login/cart steps */}
          <Link href="/cart" className="btn btn-ghost btn-circle" aria-label="Cart">
            <CartIcon />
          </Link>
          <Link href="/login" className="btn btn-ghost btn-sm gap-2">
            <UserIcon />
            <span className="hidden sm:inline">Login</span>
          </Link>
        </div>
      </nav>
    </header>
  );
}
