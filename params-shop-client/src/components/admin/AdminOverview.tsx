'use client';
// /admin: what needs the admin's attention today, in one screen.
//   - 4 numbers: today's orders, today's revenue, orders waiting for a call, low-stock variants
//   - sales over the last 7 / 30 / 90 days (SalesAnalytics)
//   - the oldest orders still waiting for confirmation (with a Call button: COD orders are confirmed by phone)
//   - the variants that are about to run out
// Loads in the browser (needs the admin's access token), again on every visit and on "Refresh".
// Times come from the server's `generatedAt`, so the page never reads the clock while rendering.
import Link from 'next/link';
import { useState } from 'react';
import StatusMessage from '@/components/checkout/StatusMessage';
import AdminHeader, { iconButton } from './AdminHeader';
import { ChevronIcon, PhoneIcon, RefreshIcon } from './icons';
import SalesAnalytics from './SalesAnalytics';
import { useMyData } from '@/components/orders/useMyData';
import { formatPrice } from '@/lib/format';
import type { AwaitingOrder, DashboardAnalytics, DashboardOverview, LowStockVariant } from '@/types/dashboard';

// Shop time (Dhaka), whatever the admin's computer is set to.
const todayFormat = new Intl.DateTimeFormat('en-GB', { weekday: 'long', day: 'numeric', month: 'long', timeZone: 'Asia/Dhaka' });
const timeFormat = new Intl.DateTimeFormat('en-GB', { hour: 'numeric', minute: '2-digit', hour12: true, timeZone: 'Asia/Dhaka' });

// "12 min", "3 h", "2 days": how long an order has been waiting.
const waitingFor = (iso: string, now: number) => {
  const minutes = Math.max(0, Math.floor((now - new Date(iso).getTime()) / 60_000));
  if (minutes < 60) return `${minutes} min`;
  const hours = Math.floor(minutes / 60);
  if (hours < 24) return `${hours} h`;
  const days = Math.floor(hours / 24);
  return `${days} ${days === 1 ? 'day' : 'days'}`;
};

export default function AdminOverview() {
  const { value, reload } = useMyData<DashboardOverview>('/dashboard/overview');
  const [days, setDays] = useState(30);
  const sales = useMyData<DashboardAnalytics>(`/dashboard/analytics?days=${days}`);
  const refresh = () => {
    reload();
    sales.reload();
  };

  if (value === null) return <Skeleton />;
  if (value === 'failed' || value === 'missing') {
    return (
      <StatusMessage title="We couldn’t load the overview" text="Check your connection and try again.">
        <button type="button" onClick={reload} className="press btn btn-primary rounded-full">
          Try again
        </button>
      </StatusMessage>
    );
  }

  const { generatedAt, today, awaitingConfirmation, lowStock } = value.data;
  // The server's clock, not the browser's: shown in the header, and the base for "waiting 3 h".
  const now = Date.parse(generatedAt);

  return (
    <>
      <AdminHeader title="Overview" subtitle={`${todayFormat.format(now)} · updated ${timeFormat.format(now)}`}>
        <button type="button" onClick={refresh} className={iconButton} aria-label="Refresh">
          <RefreshIcon />
        </button>
      </AdminHeader>

      <div className="grid grid-cols-3 gap-3 xl:grid-cols-5">
        {/* The number of the day gets the brand colour and the most room. */}
        <section className="col-span-3 rounded-3xl bg-linear-to-br from-primary to-primary/80 p-5 text-primary-content shadow-lg shadow-primary/25 xl:col-span-2 dark:from-[#2b3a8c] dark:to-[#4a5bc4] dark:text-white">
          <p className="text-sm font-medium opacity-85">Revenue today</p>
          <p className="mt-1 font-display text-4xl font-bold tracking-tight break-words tabular-nums sm:text-5xl">
            {formatPrice(today.revenue)}
          </p>
          <p className="mt-2 text-xs opacity-75">Not counting cancelled or returned orders</p>
        </section>
        <Stat label="Orders today" value={today.orders.toLocaleString('en-IN')} href="/admin/orders" />
        <Stat label="To confirm" value={String(awaitingConfirmation.count)} href="/admin/orders?status=pending"
          dot={awaitingConfirmation.count > 0 ? 'var(--dot-pending)' : undefined} />
        <Stat label="Low stock" value={String(lowStock.count)} href="#low-stock"
          dot={lowStock.count > 0 ? 'var(--color-error)' : undefined} />
      </div>

      <SalesAnalytics days={days} onDaysChange={setDays} value={sales.value} onRetry={sales.reload} />

      <div className="mt-8 grid grid-cols-[minmax(0,1fr)] items-start gap-8 xl:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] xl:gap-6">
        <Panel title="Awaiting confirmation" count={awaitingConfirmation.count}
          link={{ href: '/admin/orders?status=pending', label: 'See all' }}
          empty="Nothing waiting. Every order is confirmed."
          more={awaitingConfirmation.count > awaitingConfirmation.orders.length
            ? `Showing the ${awaitingConfirmation.orders.length} oldest of ${awaitingConfirmation.count}.` : undefined}>
          {awaitingConfirmation.orders.map((order) => <AwaitingRow key={order._id} order={order} now={now} />)}
        </Panel>

        <Panel id="low-stock" title="Low stock" count={lowStock.count}
          link={{ href: '/admin/inventory?view=low', label: 'See all' }} empty="Every variant has more than enough stock."
          more={`${lowStock.count > lowStock.variants.length
            ? `Showing the ${lowStock.variants.length} emptiest of ${lowStock.count}. ` : ''}Low means ${lowStock.threshold} or fewer left.`}>
          {lowStock.variants.map((variant) => <LowStockRow key={variant.variantId} variant={variant} />)}
        </Panel>
      </div>
    </>
  );
}

function Stat({ label, value, href, dot }: { label: string; value: string; href: string; dot?: string }) {
  return (
    <Link href={href} className="press surface flex min-w-0 flex-col justify-between gap-2 p-3 sm:p-4">
      <span className="flex items-start justify-between gap-1 text-xs leading-tight font-medium text-base-content/70 sm:text-sm">
        {label}
        {dot && <span aria-hidden="true" className="mt-1 size-2 shrink-0 rounded-full" style={{ backgroundColor: dot }} />}
      </span>
      <span className="font-display text-2xl font-bold tracking-tight break-all tabular-nums sm:text-3xl">{value}</span>
    </Link>
  );
}

type PanelProps = {
  id?: string;
  title: string;
  count: number;
  empty: string;
  more?: string;
  link?: { href: string; label: string };
  children: React.ReactNode;
};

// A titled, grouped list.
function Panel({ id, title, count, empty, more, link, children }: PanelProps) {
  return (
    <section id={id} className="scroll-mt-20">
      <h2 className="mb-2 flex items-center gap-2 px-1 font-display text-lg font-bold tracking-tight">
        {title}
        {count > 0 && <span className="rounded-full bg-base-300/70 px-2 py-0.5 text-xs tabular-nums">{count}</span>}
        {link && count > 0 && (
          <Link href={link.href} className="ml-auto text-sm font-semibold text-primary">
            {link.label}
          </Link>
        )}
      </h2>
      <div className="surface overflow-hidden">
        {count === 0 ? (
          <p className="px-4 py-8 text-center text-base-content/70">{empty}</p>
        ) : (
          <ul className="divide-y divide-base-300/70">{children}</ul>
        )}
      </div>
      {more && <p className="mt-2 px-1 text-sm text-base-content/60">{more}</p>}
    </section>
  );
}

// The row opens the order; the round button beside it phones the customer.
function AwaitingRow({ order, now }: { order: AwaitingOrder; now: number }) {
  return (
    <li className="flex items-center gap-2 pr-3 break-words">
      <Link href={`/admin/orders/${order._id}`} className="flex min-w-0 flex-1 items-center gap-3 py-3 pl-4 active:opacity-60">
        <span className="min-w-0 flex-1">
          <span className="block truncate font-semibold">{order.customerName}</span>
          <span className="block text-sm text-base-content/70">
            <span className="font-mono">{order.orderNumber}</span> · {order.district}
          </span>
          <span className="block text-xs text-base-content/60">
            {order.itemCount} {order.itemCount === 1 ? 'item' : 'items'} · waiting {waitingFor(order.createdAt, now)}
          </span>
        </span>
        <span className="font-semibold tabular-nums">{formatPrice(order.totalPrice)}</span>
      </Link>
      <a href={`tel:${order.phone}`} className="press btn btn-circle btn-accent" aria-label={`Call ${order.customerName}, ${order.phone}`}>
        <PhoneIcon />
      </a>
    </li>
  );
}

function LowStockRow({ variant }: { variant: LowStockVariant }) {
  const soldOut = variant.stock === 0;
  const colour = soldOut ? 'var(--color-error)' : 'var(--dot-pending)';
  return (
    <li>
      <Link href={`/admin/products/${variant.productId}`} className="flex items-center gap-3 py-3 pr-3 pl-4 break-words active:opacity-60">
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{variant.productName}</span>
          <span className="block text-sm text-base-content/70">
            {variant.title}
            {variant.sku && <span className="font-mono"> · {variant.sku}</span>}
          </span>
        </span>
        <span className="rounded-full px-2.5 py-1 text-xs font-semibold whitespace-nowrap"
          style={{ backgroundColor: `color-mix(in oklab, ${colour} 16%, transparent)` }}>
          {soldOut ? 'Sold out' : `${variant.stock} left`}
        </span>
        <ChevronIcon className="size-4 text-base-content/40" />
      </Link>
    </li>
  );
}

function Skeleton() {
  return (
    <div aria-hidden="true">
      <div className="skeleton mb-5 h-14 w-56 rounded-2xl" />
      <div className="grid grid-cols-3 gap-3 xl:grid-cols-5">
        <div className="skeleton col-span-3 h-36 rounded-3xl xl:col-span-2" />
        {[0, 1, 2].map((i) => <div key={i} className="skeleton h-24 rounded-3xl xl:h-36" />)}
      </div>
      <div className="skeleton mt-8 h-72 rounded-3xl" />
    </div>
  );
}
