'use client';
// The "Sales" part of the admin overview. One period picker on top; everything below it follows it.
// The parent loads the data (so its Refresh button reloads this too).
import Link from 'next/link';
import { useState } from 'react';
import BarList from './BarList';
import SalesChart from './SalesChart';
import { STATUS_DOT } from './AdminStatusBadge';
import { chip } from './formStyles';
import type { Loaded } from '@/components/orders/useMyData';
import { ADMIN_STATUS_LABEL } from '@/lib/adminOrders';
import { formatPrice } from '@/lib/format';
import type { DashboardAnalytics } from '@/types/dashboard';
import type { OrderStatus } from '@/types/order';

const PERIODS = [7, 30, 90];
const plural = (n: number, word: string) => `${n.toLocaleString('en-IN')} ${word}${n === 1 ? '' : 's'}`;

type Props = {
  days: number;
  onDaysChange: (days: number) => void;
  value: Loaded<DashboardAnalytics>;
  onRetry: () => void;
};

export default function SalesAnalytics({ days, onDaysChange, value, onRetry }: Props) {
  const fresh = value && typeof value === 'object' ? value.data : null;
  // While another period loads, keep showing the last numbers (dimmed) instead of jumping to a blank box.
  const [last, setLast] = useState(fresh);
  if (fresh && fresh !== last) setLast(fresh);
  const data = fresh ?? last;
  const failed = value === 'failed' || value === 'missing';

  return (
    <section aria-labelledby="sales-title" className="mt-8">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h2 id="sales-title" className="px-1 font-display text-2xl font-bold tracking-tight">Sales</h2>
        <div role="group" aria-label="Period" className="flex gap-2">
          {PERIODS.map((period) => (
            <button key={period} type="button" onClick={() => onDaysChange(period)}
              aria-current={days === period ? 'page' : undefined} aria-pressed={days === period}
              className={`${chip} cursor-pointer`}>
              {period} days
            </button>
          ))}
        </div>
      </div>

      {failed ? (
        <div className="surface p-6 text-center">
          <p className="mb-3">We couldn’t load the sales numbers.</p>
          <button type="button" onClick={onRetry} className="press btn btn-primary rounded-full">Try again</button>
        </div>
      ) : !data ? (
        <div aria-hidden="true" className="skeleton h-96 rounded-3xl" />
      ) : (
        <div className={`space-y-3 transition-opacity xl:space-y-4 ${fresh ? '' : 'opacity-50'}`} aria-busy={!fresh}>
          <Numbers data={data} />
          <SalesChart series={data.series} />
          <Breakdowns data={data} />
        </div>
      )}
    </section>
  );
}

function Numbers({ data }: { data: DashboardAnalytics }) {
  const { totals, previous, period } = data;
  const tiles = [
    { label: 'Revenue', value: formatPrice(totals.revenue), now: totals.revenue, before: previous.revenue },
    { label: 'Orders', value: totals.orders.toLocaleString('en-IN'), now: totals.orders, before: previous.orders },
    { label: 'Average order', value: formatPrice(totals.averageOrderValue), now: totals.averageOrderValue,
      before: previous.averageOrderValue },
    { label: 'Items sold', value: totals.units.toLocaleString('en-IN'), now: totals.units, before: previous.units },
  ];
  return (
    <div>
      <dl className="grid grid-cols-2 gap-3 lg:grid-cols-4">
        {tiles.map((tile) => (
          <div key={tile.label} className="surface min-w-0 p-3 sm:p-4">
            <dt className="text-sm font-medium text-base-content/70">{tile.label}</dt>
            <dd className="font-display text-2xl font-bold tracking-tight break-all">{tile.value}</dd>
            <dd><Change now={tile.now} before={tile.before} /></dd>
          </div>
        ))}
      </dl>
      <p className="mt-2 px-1 text-xs text-base-content/60">
        Compared with the {period.days} days before. Cancelled and returned orders are not counted.
      </p>
    </div>
  );
}

// "▲ 12% " in green or "▼ 8%" in red. With nothing to compare against there is no percentage.
function Change({ now, before }: { now: number; before: number }) {
  if (!before) return <span className="text-xs text-base-content/60">{now ? 'Nothing before' : 'No change'}</span>;
  const percent = Math.round(((now - before) / before) * 100);
  if (!percent) return <span className="text-xs text-base-content/60">No change</span>;
  const up = percent > 0;
  return (
    <span className="text-xs font-semibold">
      <span aria-hidden="true" style={{ color: up ? 'var(--dot-delivered)' : 'var(--color-error)' }}>
        {up ? '▲' : '▼'}
      </span>{' '}
      <span className="sr-only">{up ? 'Up' : 'Down'} </span>
      {Math.abs(percent).toLocaleString('en-IN')}%
    </span>
  );
}

function Breakdowns({ data }: { data: DashboardAnalytics }) {
  const { topProducts, categories, districts, status, customers } = data;
  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-3 md:grid-cols-2 xl:gap-4">
      <BarList title="Best sellers" hint="By money made, without delivery fees" rows={topProducts.map((p) => ({
        key: p.productId, label: p.name, note: `${p.quantity} sold`, value: p.revenue,
        display: formatPrice(p.revenue), href: `/admin/products/${p.productId}`,
      }))} />
      <BarList title="Sales by category" hint="Main categories, without delivery fees" rows={categories.map((c) => ({
        key: c.categoryId ?? 'other', label: c.name, note: plural(c.quantity, 'item'), value: c.revenue,
        display: formatPrice(c.revenue),
      }))} />
      <BarList title="Top districts" rows={districts.map((d) => ({
        key: d.district, label: d.district, note: plural(d.orders, 'order'), value: d.revenue,
        display: formatPrice(d.revenue),
      }))} />
      <OrderStatuses status={status} />
      <Customers customers={customers} />
    </div>
  );
}

function OrderStatuses({ status }: { status: DashboardAnalytics['status'] }) {
  return (
    <section className="surface p-4 sm:p-5">
      <h3 className="font-display text-lg font-bold tracking-tight">Order status</h3>
      <p className="text-xs text-base-content/60">{plural(status.placed, 'order')} placed in this period</p>
      <ul className="mt-3 space-y-2 text-sm">
        {(Object.keys(status.counts) as OrderStatus[]).map((key) => (
          <li key={key} className="flex items-center gap-2">
            <span aria-hidden="true" className="size-2 rounded-full" style={{ backgroundColor: STATUS_DOT[key] }} />
            <span className="flex-1">{ADMIN_STATUS_LABEL[key]}</span>
            <span className="font-semibold tabular-nums">{status.counts[key]}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-3 grid grid-cols-2 gap-3 border-t border-base-300/70 pt-3">
        <div>
          <dt className="text-xs text-base-content/60">Cancel rate</dt>
          <dd className="text-lg font-bold">{status.cancelRate}%</dd>
        </div>
        <div>
          <dt className="text-xs text-base-content/60">Return rate</dt>
          <dd className="text-lg font-bold">{status.returnRate}%</dd>
        </div>
      </dl>
    </section>
  );
}

function Customers({ customers }: { customers: DashboardAnalytics['customers'] }) {
  const groups = [
    { label: 'New', count: customers.newBuyers, colour: 'var(--chart-1)' },
    { label: 'Returning', count: customers.returningBuyers, colour: 'var(--chart-2)' },
  ];
  return (
    <section className="surface p-4 sm:p-5 md:col-span-2">
      <h3 className="font-display text-lg font-bold tracking-tight">Customers</h3>
      <p className="text-xs text-base-content/60">{plural(customers.buyers, 'customer')} bought in this period</p>
      {customers.buyers > 0 && (
        <>
          {/* One bar split into the two groups; the legend under it gives the numbers. */}
          <div aria-hidden="true" className="mt-3 flex h-2 gap-0.5 overflow-hidden rounded-full">
            {groups.filter((g) => g.count > 0).map((g) => (
              <span key={g.label} style={{ flexGrow: g.count, backgroundColor: g.colour }} />
            ))}
          </div>
          <ul className="mt-2 flex gap-5 text-sm">
            {groups.map((g) => (
              <li key={g.label} className="flex items-center gap-1.5">
                <span aria-hidden="true" className="size-2 rounded-full" style={{ backgroundColor: g.colour }} />
                {g.label} <span className="font-semibold">{g.count}</span>
              </li>
            ))}
          </ul>
          <h4 className="mt-4 mb-1 text-sm font-semibold">Top customers</h4>
          <ul className="divide-y divide-base-300/70 text-sm">
            {customers.top.map((c) => (
              <li key={c.userId}>
                <Link href={`/admin/customers/${c.userId}`} className="press tap flex items-center justify-between gap-3 py-2">
                  <span className="min-w-0 truncate">
                    {c.name} <span className="text-base-content/60">· {plural(c.orders, 'order')}</span>
                  </span>
                  <span className="font-semibold tabular-nums">{formatPrice(c.spent)}</span>
                </Link>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
}
