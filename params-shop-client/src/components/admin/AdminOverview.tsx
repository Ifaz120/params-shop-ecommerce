'use client';
// /admin: what needs the admin's attention today, in one screen.
//   - 4 numbers: today's orders, today's revenue, orders waiting for a call, low-stock variants
//   - the oldest orders still waiting for confirmation (with a Call button: COD orders are confirmed by phone)
//   - the variants that are about to run out
// Loads in the browser (needs the admin's access token), again on every visit and on "Refresh".
// Times come from the server's `generatedAt`, so the page never reads the clock while rendering.
import Link from 'next/link';
import StatusMessage from '@/components/checkout/StatusMessage';
import { useMyData } from '@/components/orders/useMyData';
import { formatPrice } from '@/lib/format';
import type { AwaitingOrder, DashboardOverview, LowStockVariant } from '@/types/dashboard';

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
  // The server's clock, not the browser's: shown next to Refresh, and the base for "waiting 3 h".
  const now = Date.parse(generatedAt);

  return (
    <>
      <div className="mb-6 flex flex-wrap items-end justify-between gap-3">
        <div>
          <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Overview</h1>
          <p className="text-base-content/70">Today, {todayFormat.format(now)}</p>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-sm text-base-content/60">Updated {timeFormat.format(now)}</span>
          <button type="button" onClick={reload} className="press btn btn-sm rounded-full border-base-300 bg-base-200">
            Refresh
          </button>
        </div>
      </div>

      <ul className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        <Stat label="Orders today" value={today.orders.toLocaleString('en-IN')} />
        <Stat label="Revenue today" value={formatPrice(today.revenue)} note="Not counting cancelled orders" />
        <Stat label="Awaiting confirmation" value={String(awaitingConfirmation.count)}
          tint={awaitingConfirmation.count > 0 ? 'var(--tint-gold)' : undefined} />
        <Stat label="Low stock" value={String(lowStock.count)} note={`${lowStock.threshold} or fewer left`}
          tint={lowStock.count > 0 ? 'var(--tint-rose)' : undefined} />
      </ul>

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-2">
        <Panel title="Awaiting confirmation" count={awaitingConfirmation.count}
          link={{ href: '/admin/orders?status=pending', label: 'See all' }}
          empty="Nothing waiting. Every order is confirmed."
          more={awaitingConfirmation.count > awaitingConfirmation.orders.length
            ? `Showing the ${awaitingConfirmation.orders.length} oldest of ${awaitingConfirmation.count}.` : undefined}>
          {awaitingConfirmation.orders.map((order) => <AwaitingRow key={order._id} order={order} now={now} />)}
        </Panel>

        <Panel title="Low stock" count={lowStock.count} empty="Every variant has more than enough stock."
          more={lowStock.count > lowStock.variants.length
            ? `Showing the ${lowStock.variants.length} emptiest of ${lowStock.count}.` : undefined}>
          {lowStock.variants.map((variant) => <LowStockRow key={variant.variantId} variant={variant} />)}
        </Panel>
      </div>
    </>
  );
}

function Stat({ label, value, note, tint }: { label: string; value: string; note?: string; tint?: string }) {
  return (
    <li className="min-w-0 rounded-3xl bg-base-200 p-3.5 sm:p-5" style={tint ? { backgroundColor: tint } : undefined}>
      <p className="text-sm text-base-content/70">{label}</p>
      {/* Small enough on a 320px phone for "৳12,34,567" to stay on one line. */}
      <p className="mt-1 font-display text-xl font-bold tracking-tight tabular-nums break-words sm:text-3xl">{value}</p>
      {note && <p className="mt-1 text-xs text-base-content/60">{note}</p>}
    </li>
  );
}

type PanelProps = {
  title: string;
  count: number;
  empty: string;
  more?: string;
  link?: { href: string; label: string };
  children: React.ReactNode;
};

function Panel({ title, count, empty, more, link, children }: PanelProps) {
  return (
    <section className="rounded-3xl bg-base-200 p-4 sm:p-5">
      <h2 className="mb-3 flex items-center gap-2 text-lg font-semibold">
        {title}
        {count > 0 && <span className="badge badge-sm h-auto bg-base-300 py-0.5 font-semibold tabular-nums">{count}</span>}
        {link && count > 0 && (
          <Link href={link.href} className="link link-primary ml-auto text-sm">
            {link.label}
          </Link>
        )}
      </h2>
      {count === 0 ? (
        <p className="py-6 text-center text-base-content/70">{empty}</p>
      ) : (
        <ul className="divide-y divide-base-300">{children}</ul>
      )}
      {more && <p className="mt-3 text-sm text-base-content/60">{more}</p>}
    </section>
  );
}

function AwaitingRow({ order, now }: { order: AwaitingOrder; now: number }) {
  return (
    <li className="flex flex-wrap items-center gap-x-4 gap-y-2 py-3 break-words">
      <div className="min-w-0 flex-1 basis-48">
        <Link href={`/admin/orders/${order._id}`} className="font-mono font-bold whitespace-nowrap hover:underline">
          {order.orderNumber}
        </Link>
        <p className="text-sm text-base-content/70">
          {order.customerName} · {order.district} · {order.itemCount} {order.itemCount === 1 ? 'item' : 'items'}
        </p>
      </div>
      {/* Price + Call stay together, on the right, also when they wrap under the name on a phone. */}
      <div className="ml-auto flex items-center gap-3">
        <div className="text-right">
          <p className="font-semibold tabular-nums">{formatPrice(order.totalPrice)}</p>
          <p className="text-sm whitespace-nowrap text-base-content/60">waiting {waitingFor(order.createdAt, now)}</p>
        </div>
        <a href={`tel:${order.phone}`} className="press btn btn-sm rounded-full btn-accent" aria-label={`Call ${order.customerName}, ${order.phone}`}>
          Call
        </a>
      </div>
    </li>
  );
}

function LowStockRow({ variant }: { variant: LowStockVariant }) {
  const soldOut = variant.stock === 0;
  return (
    <li className="flex items-center gap-4 py-3 break-words">
      <div className="min-w-0 flex-1">
        <Link href={`/admin/products/${variant.productId}`} className="font-semibold hover:underline">
          {variant.productName}
        </Link>
        <p className="text-sm text-base-content/70">
          {variant.title}
          {variant.sku && <span className="font-mono"> · {variant.sku}</span>}
        </p>
      </div>
      <span className={`badge h-auto py-1 font-semibold whitespace-nowrap ${soldOut ? 'badge-error' : 'badge-warning'}`}>
        {soldOut ? 'Sold out' : `${variant.stock} left`}
      </span>
    </li>
  );
}

function Skeleton() {
  return (
    <div aria-hidden="true">
      <div className="skeleton mb-6 h-14 w-56 rounded-2xl" />
      <div className="grid grid-cols-2 gap-3 sm:gap-4 lg:grid-cols-4">
        {[0, 1, 2, 3].map((i) => <div key={i} className="skeleton h-28 rounded-3xl" />)}
      </div>
      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <div className="skeleton h-72 rounded-3xl" />
        <div className="skeleton h-72 rounded-3xl" />
      </div>
    </div>
  );
}
