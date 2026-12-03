'use client';
// The admin section's own menu.
//   - wide screens: a sidebar that stays put while the page scrolls
//   - phones: a tab bar under the thumb (3 daily pages + "More", which opens a sheet with the rest)
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useLayoutEffect, useRef } from 'react';
import {
  CategoriesIcon, CustomersIcon, InventoryIcon, MoreIcon, OrdersIcon, OverviewIcon, ProductsIcon, SettingsIcon, ShopIcon,
} from './icons';

const LINKS = [
  { href: '/admin', label: 'Overview', Icon: OverviewIcon },
  { href: '/admin/orders', label: 'Orders', Icon: OrdersIcon },
  { href: '/admin/products', label: 'Products', Icon: ProductsIcon },
  { href: '/admin/inventory', label: 'Inventory', Icon: InventoryIcon },
  { href: '/admin/categories', label: 'Categories', Icon: CategoriesIcon },
  { href: '/admin/customers', label: 'Customers', Icon: CustomersIcon },
  { href: '/admin/settings', label: 'Settings', Icon: SettingsIcon },
];
const TABS = LINKS.slice(0, 3);
const MORE = LINKS.slice(3);

// The current page: primary at 12% with primary text and a 3px primary bar on the left (the tab bar's look), instead of a
// solid fill. Colours ease over 200ms (`press`).
const row =
  'press relative flex items-center gap-3 rounded-2xl px-3 font-medium hover:bg-base-300/50 ' +
  'before:absolute before:inset-y-2.5 before:left-0 before:w-[3px] before:rounded-full before:bg-primary before:opacity-0 ' +
  'aria-[current=page]:bg-primary/12 aria-[current=page]:font-semibold aria-[current=page]:text-primary aria-[current=page]:before:opacity-100';
const tab =
  'press group flex min-h-14 min-w-0 flex-1 cursor-pointer flex-col items-center justify-center gap-0.5 text-[0.7rem] font-semibold tracking-wide text-base-content/60 aria-[current=page]:text-primary';
const tabIcon =
  'flex h-7 w-14 items-center justify-center rounded-full transition-colors duration-200 ease-(--ease-out-strong) group-aria-[current=page]:bg-primary/12';

export default function AdminNav() {
  const pathname = usePathname();
  const sheet = useRef<HTMLDialogElement>(null);
  const current = (href: string) =>
    pathname === href || (href !== '/admin' && pathname.startsWith(`${href}/`)) ? ('page' as const) : undefined;
  const close = () => sheet.current?.close();

  // Next.js keeps a left page alive: never come back to an open sheet.
  useLayoutEffect(() => () => sheet.current?.close(), []);

  return (
    <>
      <nav aria-label="Admin" className="surface sticky top-20 hidden space-y-1 self-start p-3 lg:block print:hidden">
        <p className="px-3 pt-1 pb-2 text-xs font-bold tracking-widest text-base-content/50 uppercase">Admin</p>
        {LINKS.map(({ href, label, Icon }) => (
          <Link key={href} href={href} aria-current={current(href)} className={`${row} h-11`}>
            <Icon />
            {label}
          </Link>
        ))}
        <Link href="/" className={`${row} mt-2 h-11 border-t border-base-300 text-base-content/70`}>
          <ShopIcon />
          View shop
        </Link>
      </nav>

      <nav aria-label="Admin"
        className="material fixed inset-x-0 bottom-0 z-30 flex border-t border-base-300/70 px-[env(safe-area-inset-left)] pb-[env(safe-area-inset-bottom)] lg:hidden print:hidden">
        {TABS.map(({ href, label, Icon }) => (
          <Link key={href} href={href} aria-current={current(href)} className={tab}>
            <span className={tabIcon}>
              <Icon />
            </span>
            {label}
          </Link>
        ))}
        <button type="button" onClick={() => sheet.current?.showModal()} aria-haspopup="dialog"
          aria-current={MORE.some((l) => current(l.href)) ? 'page' : undefined} className={tab}>
          <span className={tabIcon}>
            <MoreIcon />
          </span>
          More
        </button>
      </nav>

      <dialog ref={sheet} aria-label="More admin pages" className="sheet p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]"
        // a press on the dimmed area behind the sheet closes it
        onClick={(event) => event.target === event.currentTarget && close()}>
        <div aria-hidden="true" className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-base-300" />
        <ul className="space-y-1">
          {MORE.map(({ href, label, Icon }) => (
            <li key={href}>
              <Link href={href} onClick={close} aria-current={current(href)} className={`${row} h-14`}>
                <Icon />
                {label}
              </Link>
            </li>
          ))}
          <li className="border-t border-base-300 pt-1">
            <Link href="/" onClick={close} className={`${row} h-14`}>
              <ShopIcon />
              View shop
            </Link>
          </li>
        </ul>
        <button type="button" onClick={close} className="press btn btn-lg mt-3 w-full rounded-full border-0 bg-base-300/60">
          Close
        </button>
      </dialog>
    </>
  );
}
