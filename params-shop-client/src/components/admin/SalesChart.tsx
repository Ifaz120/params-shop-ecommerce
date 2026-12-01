'use client';
// Revenue or orders per day, as one line over a soft fill (Recharts). One measure at a time: money and
// order counts have very different sizes, and two scales on one chart mislead.
// Hover, touch or the arrow keys show a day's numbers; "Show as table" gives them all without a pointer.
import { useState } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatPrice } from '@/lib/format';
import type { SalesDay } from '@/types/dashboard';

const MEASURES = [
  { key: 'revenue', label: 'Revenue' },
  { key: 'orders', label: 'Orders' },
] as const;

// The dates are already Dhaka calendar days, so format them as UTC to keep them unchanged.
const dayFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const day = (date: string) => dayFormat.format(new Date(date));
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }); // 1.35K on the axis
const orderCount = (n: number) => `${n} ${n === 1 ? 'order' : 'orders'}`;
const tick = { fontSize: 12, fill: 'currentColor', opacity: 0.6 };

export default function SalesChart({ series }: { series: SalesDay[] }) {
  const [measure, setMeasure] = useState<(typeof MEASURES)[number]['key']>('revenue');
  const empty = series.every((point) => point.orders === 0);

  return (
    <section className="surface p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-lg font-bold tracking-tight">
          {measure === 'revenue' ? 'Revenue' : 'Orders'} per day
        </h3>
        <div role="group" aria-label="Show in the chart" className="flex rounded-full bg-base-300/50 p-0.5">
          {MEASURES.map(({ key, label }) => (
            <button key={key} type="button" onClick={() => setMeasure(key)} aria-pressed={measure === key}
              className="press tap h-8 cursor-pointer rounded-full px-3 text-xs font-semibold aria-pressed:bg-base-200 aria-pressed:shadow-sm">
              {label}
            </button>
          ))}
        </div>
      </div>

      {empty ? (
        <p className="flex h-56 items-center justify-center text-center text-base-content/70 sm:h-72">
          No sales in this period yet.
        </p>
      ) : (
        <div className="h-56 sm:h-72">
          <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={series} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
              <CartesianGrid vertical={false} stroke="var(--color-base-300)" />
              <XAxis dataKey="date" tickFormatter={day} tick={tick} tickLine={false}
                axisLine={{ stroke: 'var(--color-base-300)' }} minTickGap={24} />
              <YAxis tickFormatter={(n: number) => compact.format(n)} tick={tick} tickLine={false} axisLine={false}
                width={42} allowDecimals={false} />
              <Tooltip content={<DayTooltip />} cursor={{ stroke: 'var(--color-base-content)', strokeOpacity: 0.25 }} />
              <Area dataKey={measure} type="linear" stroke="var(--chart-1)" strokeWidth={2} fill="var(--chart-1)"
                fillOpacity={0.1} isAnimationActive={false}
                activeDot={{ r: 5, strokeWidth: 2, stroke: 'var(--color-base-200)' }} />
            </AreaChart>
          </ResponsiveContainer>
        </div>
      )}

      {!empty && (
        <details className="mt-2">
          <summary className="tap flex w-fit cursor-pointer items-center text-sm font-semibold text-primary">
            Show as table
          </summary>
          <div className="mt-2 max-h-64 overflow-auto">
            <table className="table table-sm tabular-nums">
              <thead>
                <tr><th>Day</th><th className="text-right">Orders</th><th className="text-right">Revenue</th></tr>
              </thead>
              <tbody>
                {series.toReversed().map((point) => (
                  <tr key={point.date}>
                    <td>{day(point.date)}</td>
                    <td className="text-right">{point.orders}</td>
                    <td className="text-right">{formatPrice(point.revenue)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </details>
      )}
    </section>
  );
}

// Recharts fills in `active` and `payload` for the day under the pointer.
function DayTooltip({ active, payload }: { active?: boolean; payload?: { payload: SalesDay }[] }) {
  const point = payload?.[0]?.payload;
  if (!active || !point) return null;
  return (
    <div className="rounded-xl border border-base-300 bg-base-200 px-3 py-2 text-sm shadow-lg">
      <p className="text-xs text-base-content/70">{day(point.date)}</p>
      <p className="font-semibold">{formatPrice(point.revenue)}</p>
      <p className="text-base-content/70">{orderCount(point.orders)}</p>
    </div>
  );
}
