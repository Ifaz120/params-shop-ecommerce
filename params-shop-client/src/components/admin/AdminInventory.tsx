'use client';
// /admin/inventory: the stock of every variant in one list, emptiest first. Type a new number and Save.
// Views: all, low stock, sold out, and "not selling" (in stock but nobody bought it lately).
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import StatusMessage from '@/components/checkout/StatusMessage';
import { useMyData } from '@/components/orders/useMyData';
import { ApiError } from '@/lib/api';
import { formatPrice } from '@/lib/format';
import { authFetch } from '@/lib/session';
import type { Inventory, InventoryRow, InventoryView } from '@/types/inventory';
import AdminHeader, { iconButton } from './AdminHeader';
import { chip, chipRow, list, primary, thumb } from './formStyles';
import { RefreshIcon } from './icons';
import Pager from './Pager';
import Pill from './Pill';
import SearchBar from './SearchBar';
import Toast, { type Message } from './Toast';

const BASE = '/admin/inventory';
const VIEWS: { key: InventoryView; label: string }[] = [
  { key: 'all', label: 'All' },
  { key: 'low', label: 'Low stock' },
  { key: 'out', label: 'Sold out' },
  { key: 'unsold', label: 'Not selling' },
];

const listHref = ({ view = 'all' as InventoryView, search = '', page = 1 }) => {
  const params = new URLSearchParams();
  if (view !== 'all') params.set('view', view);
  if (search) params.set('search', search);
  if (page > 1) params.set('page', String(page));
  const query = params.toString();
  return query ? `${BASE}?${query}` : BASE;
};

export default function AdminInventory() {
  const router = useRouter();
  const params = useSearchParams();
  const view = VIEWS.find((v) => v.key === params.get('view'))?.key ?? 'all';
  const search = (params.get('search') ?? '').trim().slice(0, 100);
  const raw = params.get('page') ?? '';
  const page = /^\d{1,6}$/.test(raw) && Number(raw) > 0 ? Number(raw) : 1;
  const query = new URLSearchParams({ view, page: String(page), ...(search && { search }) });
  const { value, reload } = useMyData<Inventory>(`/inventory?${query}`);
  const [message, setMessage] = useState<Message>(null);

  const loaded = value && typeof value === 'object' ? value : null;
  const data = loaded?.data;

  // Reload either way: after a save the counts change, after a refusal the row shows the real stock.
  const save = async (row: InventoryRow, stock: number) => {
    setMessage(null);
    try {
      await authFetch(`/inventory/${row.variantId}`, { method: 'PATCH', body: { stock, expectedStock: row.stock } });
      setMessage({ text: `${row.productName} (${row.title}): stock is now ${stock}.`, isError: false });
    } catch (error) {
      setMessage({ text: error instanceof ApiError ? error.message : 'Couldn’t save. Please try again.', isError: true });
    }
    reload();
  };

  return (
    <>
      <AdminHeader title="Inventory"
        subtitle={data ? `${data.counts.all} ${data.counts.all === 1 ? 'variant' : 'variants'}` : ' '}>
        <button type="button" onClick={reload} className={iconButton} aria-label="Refresh">
          <RefreshIcon />
        </button>
      </AdminHeader>
      <SearchBar value={search} label="Name, brand or SKU"
        onSearch={(text) => router.push(listHref({ view, search: text }))} />
      <nav aria-label="Filter stock" className={chipRow}>
        {VIEWS.map(({ key, label }) => (
          <Link key={key} href={listHref({ view: key, search })} aria-current={key === view ? 'page' : undefined} className={chip}>
            {label}
            {data && <span className="ml-1.5 opacity-70 tabular-nums">{data.counts[key]}</span>}
          </Link>
        ))}
      </nav>
      {data && view === 'low' && <p className="mb-3 px-1 text-sm text-base-content/60">Low means {data.threshold} or fewer left.</p>}
      {data && view === 'unsold' && (
        <p className="mb-3 px-1 text-sm text-base-content/60">
          In stock, but not bought in {data.soldWindowDays} days. Products added in that time are left out.
        </p>
      )}

      {value === null ? (
        <div className="space-y-3" role="status" aria-label="Loading inventory">
          <div className="skeleton h-24 rounded-3xl" />
          <div className="skeleton h-24 rounded-3xl" />
        </div>
      ) : !loaded || !data ? (
        <StatusMessage title="We couldn’t load the inventory" text="Check your connection and try again.">
          <button type="button" onClick={reload} className={primary}>Try again</button>
        </StatusMessage>
      ) : !data.variants.length ? (
        <StatusMessage title="Nothing here"
          text={view === 'all' && !search && page === 1 ? 'Add a product to see its stock.' : 'No variant matches this filter.'}>
          <Link href={BASE} className={primary}>Show all stock</Link>
        </StatusMessage>
      ) : (
        <>
          <ul className={list}>
            {/* key includes the stock: when it changes, the box starts again from the new number. */}
            {data.variants.map((row) => (
              <Row key={`${row.variantId}:${row.stock}`} row={row} threshold={data.threshold}
                days={data.soldWindowDays} onSave={save} />
            ))}
          </ul>
          <Pager page={page} totalPages={loaded.meta?.totalPages} href={(p) => listHref({ view, search, page: p })} />
        </>
      )}
      <Toast message={message} onClose={() => setMessage(null)} />
    </>
  );
}

type RowProps = {
  row: InventoryRow;
  threshold: number;
  days: number;
  onSave: (row: InventoryRow, stock: number) => Promise<void>;
};

function Row({ row, threshold, days, onSave }: RowProps) {
  const [text, setText] = useState(String(row.stock));
  const [busy, setBusy] = useState(false);
  const changed = text !== String(row.stock);
  const valid = /^\d{1,7}$/.test(text) && Number(text) <= 1_000_000;
  const name = row.title === 'Default' ? row.productName : `${row.productName} (${row.title})`;

  return (
    <li className="flex flex-wrap items-center gap-3 p-3 break-words sm:p-4">
      <Link href={`/admin/products/${row.productId}`} className="press flex min-w-0 flex-1 basis-64 items-center gap-3">
        <span className={thumb}>
          {row.image && <Image src={row.image} alt="" fill sizes="56px" unoptimized className="object-cover" />}
        </span>
        <span className="min-w-0 flex-1">
          <span className="block font-semibold">{row.productName}</span>
          <span className="block text-sm text-base-content/70">
            {row.title !== 'Default' && `${row.title} · `}
            {formatPrice(row.price)}
            {row.sku && <span className="font-mono"> · {row.sku}</span>}
          </span>
          <span className="mt-1 flex flex-wrap items-center gap-2">
            {!row.onSale ? <Pill>Hidden</Pill>
              : row.stock === 0 ? <Pill tone="bad">Sold out</Pill>
              : row.stock <= threshold ? <Pill tone="warn">Low</Pill> : null}
            <span className="text-xs text-base-content/60">{row.sold} sold in {days} days</span>
          </span>
        </span>
      </Link>

      <form className="ml-auto flex items-center gap-2"
        onSubmit={async (event) => {
          event.preventDefault();
          if (!changed || !valid || busy) return;
          setBusy(true);
          await onSave(row, Number(text));
          setBusy(false);
        }}>
        <label className="text-xs font-semibold text-base-content/60" htmlFor={`stock-${row.variantId}`}>
          Stock<span className="sr-only"> of {name}</span>
        </label>
        <input id={`stock-${row.variantId}`} inputMode="numeric" value={text} aria-invalid={!valid}
          onChange={(event) => setText(event.target.value.trim())}
          className="input h-11 w-24 rounded-2xl border-base-300 bg-base-100 text-right text-base tabular-nums aria-invalid:border-error" />
        <button type="submit" disabled={!changed || !valid || busy} className="press btn btn-primary h-11 rounded-full">
          Save
        </button>
      </form>
    </li>
  );
}
