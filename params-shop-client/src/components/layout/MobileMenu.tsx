'use client';
// The ☰ menu on phones. Client component because it must close itself: after a link is tapped,
// on a tap outside, and on Escape.
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { siteConfig } from '@/config/site';
import { MenuIcon } from '@/components/icons';

export default function MobileMenu() {
  const pathname = usePathname();
  // Which page the menu was opened on: moving to another page closes it by itself.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const box = useRef<HTMLDivElement>(null);
  const open = openOn === pathname;

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: PointerEvent) => !box.current?.contains(e.target as Node) && setOpenOn(null);
    const onKey = (e: KeyboardEvent) => e.key === 'Escape' && setOpenOn(null);
    document.addEventListener('pointerdown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('pointerdown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  useLayoutEffect(() => () => setOpenOn(null), []);

  return (
    <div ref={box} className="relative md:hidden">
      <button type="button" onClick={() => setOpenOn(open ? null : pathname)} aria-expanded={open}
        aria-label="Menu" className="press btn btn-ghost btn-circle">
        <MenuIcon />
      </button>
      {open && (
        // swap-in + origin-top-left: the panel grows out of the button that opened it.
        <ul className="swap-in absolute top-12 left-0 z-10 w-56 origin-top-left rounded-2xl border border-base-300 bg-base-200 p-2 shadow-lg">
          {siteConfig.mainNav.map((item) => (
            <li key={item.href}>
              <Link href={item.href} onClick={() => setOpenOn(null)} aria-current={pathname === item.href ? 'page' : undefined}
                className="flex min-h-11 items-center rounded-xl px-3 aria-[current=page]:bg-primary/10 aria-[current=page]:font-semibold aria-[current=page]:text-primary">
                {item.label}
              </Link>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}

// Holds the button's space until the path is known.
export const MenuPlaceholder = () => <div className="size-10 md:hidden" aria-hidden="true" />;
