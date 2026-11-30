// The top of every admin page: where you are, one line about it, and the page's buttons.
import Link from 'next/link';
import type { ReactNode } from 'react';
import { BackIcon } from './icons';

type Props = {
  title: ReactNode;
  subtitle?: ReactNode;
  back?: { href: string; label: string };
  badge?: ReactNode;
  children?: ReactNode; // buttons
};

export const iconButton = 'press btn btn-circle border-base-300 bg-base-200 shadow-sm';

export default function AdminHeader({ title, subtitle, back, badge, children }: Props) {
  return (
    <header className="mb-5">
      {back && (
        <Link href={back.href} className="press -ml-1.5 mb-1 inline-flex min-h-10 items-center gap-0.5 font-semibold text-primary">
          <BackIcon />
          {back.label}
        </Link>
      )}
      <div className="flex items-center justify-between gap-3">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-x-3 gap-y-1">
            <h1 className="font-display text-3xl leading-tight font-bold tracking-tight break-words sm:text-4xl">{title}</h1>
            {badge}
          </div>
          {subtitle && <p className="text-sm text-base-content/70">{subtitle}</p>}
        </div>
        {children && <div className="flex shrink-0 items-center gap-2">{children}</div>}
      </div>
    </header>
  );
}
