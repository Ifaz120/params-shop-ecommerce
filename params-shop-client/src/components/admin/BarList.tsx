// A ranked list where each row has a thin bar showing its size against the biggest one. Used for
// best sellers, categories and districts. Plain HTML: every value is written out, so no tooltip is needed.
import Link from 'next/link';

export type BarRow = { key: string; label: string; note?: string; value: number; display: string; href?: string };

export default function BarList({ title, rows, hint }: { title: string; rows: BarRow[]; hint?: string }) {
  const max = Math.max(...rows.map((row) => row.value), 1);
  return (
    <section className="surface p-4 sm:p-5">
      <h3 className="font-display text-lg font-bold tracking-tight">{title}</h3>
      {hint && <p className="text-xs text-base-content/60">{hint}</p>}
      {rows.length === 0 ? (
        <p className="py-6 text-center text-base-content/70">Nothing sold in this period.</p>
      ) : (
        <ol className="mt-3 space-y-3">
          {rows.map((row) => {
            const content = (
              <>
                <span className="flex items-baseline justify-between gap-3">
                  <span className="min-w-0 truncate font-medium">{row.label}</span>
                  <span className="font-semibold whitespace-nowrap tabular-nums">{row.display}</span>
                </span>
                {row.note && <span className="block text-xs text-base-content/60">{row.note}</span>}
                <span aria-hidden="true" className="mt-1 block h-1.5">
                  <span className="block h-full rounded-r-full bg-(--chart-1)"
                    style={{ width: `${(row.value / max) * 100}%` }} />
                </span>
              </>
            );
            return (
              <li key={row.key} className="text-sm">
                {row.href ? <Link href={row.href} className="press block">{content}</Link> : content}
              </li>
            );
          })}
        </ol>
      )}
    </section>
  );
}
