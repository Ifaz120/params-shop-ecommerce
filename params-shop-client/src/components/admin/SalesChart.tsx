'use client';
// Revenue or orders per day, as one smooth (monotone: never overshoots a day's value) line over a soft fill (Recharts). One measure at a time: money and
// order counts have very different sizes, and two scales on one chart mislead.
// Hover, touch or the arrow keys show a day's numbers; "Show as table" gives them all without a pointer.
import { useState } from 'react';
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { formatPrice } from '@/lib/format';
import Segmented from './Segmented';
import type { SalesDay } from '@/types/dashboard';

const MEASURES = [
  { value: 'revenue', label: 'Revenue' },
  { value: 'orders', label: 'Orders' },
] as const;
// With only a few days of sales, a lone dot per sale day shows where the line's corners come from.
const FEW_SALE_DAYS = 8;

// The dates are already Dhaka calendar days, so format them as UTC to keep them unchanged.
const dayFormat = new Intl.DateTimeFormat('en-GB', { day: 'numeric', month: 'short', timeZone: 'UTC' });
const day = (date: string) => dayFormat.format(new Date(date));
const compact = new Intl.NumberFormat('en-US', { notation: 'compact', maximumFractionDigits: 2 }); // 1.35K on the axis
const orderCount = (n: number) => `${n} ${n === 1 ? 'order' : 'orders'}`;
const tick = { fontSize: 12, fill: 'currentColor', opacity: 0.6 };

export default function SalesChart({ series }: { series: SalesDay[] }) {
  const [measure, setMeasure] = useState<(typeof MEASURES)[number]['value']>('revenue');
  const empty = series.every((point) => point.orders === 0);
  const saleDays = series.filter((point) => point.orders > 0).length;
  // A dot on each day with sales (none on empty days), only when there are few of them.
  const dot = saleDays < FEW_SALE_DAYS
    ? ({ cx, cy, index, payload }: { cx?: number; cy?: number; index?: number; payload?: SalesDay }) =>
        payload && payload.orders > 0 && cx !== undefined && cy !== undefined
          ? <circle key={`dot-${index}`} cx={cx} cy={cy} r={3.5} fill="var(--chart-1)" stroke="var(--color-base-200)" strokeWidth={1.5} />
          : <g key={`dot-${index}`} />
    : false;
  // Revenue ticks carry the taka sign: ৳1.35K.
  const yTick = (n: number) => (measure === 'revenue' ? `৳${compact.format(n)}` : compact.format(n));

  return (
    <section className="surface p-4 sm:p-5">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-display text-lg font-bold tracking-tight">
          {measure === 'revenue' ? 'Revenue' : 'Orders'} per day
        </h3>
        <Segmented label="Show in the chart" options={MEASURES} value={measure} onChange={setMeasure} />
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
              <YAxis tickFormatter={yTick} tick={tick} tickLine={false} axisLine={false}
                width={measure === 'revenue' ? 50 : 42} allowDecimals={false} />
              <Tooltip content={<DayTooltip />} cursor={{ stroke: 'var(--color-base-content)', strokeOpacity: 0.25 }} />
              <Area dataKey={measure} type="monotone" stroke="var(--chart-1)" strokeWidth={2} fill="var(--chart-1)"
                fillOpacity={0.1} isAnimationActive={false} dot={dot}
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
