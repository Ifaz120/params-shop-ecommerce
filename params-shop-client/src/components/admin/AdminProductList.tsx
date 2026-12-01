'use client';
// /admin/products: every product, hidden ones included, newest first. Search by name, brand or SKU.
// "Select" shows or hides several products at once.
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import { useState } from 'react';
import StatusMessage from '@/components/checkout/StatusMessage';
import { useMyData } from '@/components/orders/useMyData';
import { formatPrice } from '@/lib/format';
import type { Product } from '@/types/product';
import AdminHeader from './AdminHeader';
import ExportButton from './ExportButton';
import { BulkBar, SelectableRow, SelectToolbar, useSelection } from './BulkSelect';
import { list, listRow, primary, small, thumb } from './formStyles';
import { ChevronIcon, PlusIcon } from './icons';
import Pager from './Pager';
import Pill from './Pill';
import SearchBar from './SearchBar';
import Toast, { type Message } from './Toast';
import { authFetch } from '@/lib/session';

const BASE = '/admin/products';

const listHref = (search: string, page = 1) => {
  const params = new URLSearchParams();
  if (search) params.set('search', search);
  if (page > 1) params.set('page', String(page));
  const query = params.toString();
  return query ? `${BASE}?${query}` : BASE;
};

export default function AdminProductList() {
  const router = useRouter();
  const params = useSearchParams();
  const search = (params.get('search') ?? '').trim().slice(0, 100);
  const raw = params.get('page') ?? '';
  const page = /^\d{1,6}$/.test(raw) && Number(raw) > 0 ? Number(raw) : 1;
  const query = new URLSearchParams({ page: String(page), limit: '20', ...(search && { search }) });
  const { value, reload } = useMyData<Product[]>(`/products/all?${query}`);
  const selection = useSelection(query.toString());
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);

  const setVisibility = async (isActive: boolean) => {
    setBusy(true);
    setMessage(null);
    try {
      const { data } = await authFetch<{ matched: number }>('/products/bulk-visibility', {
        method: 'POST',
        body: { ids: selection.ids, isActive },
      });
      const what = `${data.matched} ${data.matched === 1 ? 'product' : 'products'}`;
      setMessage({ text: isActive ? `${what} now visible.` : `${what} hidden from the shop.`, isError: false });
      selection.stop();
    } catch {
      setMessage({ text: 'Couldn’t update the products. Please try again.', isError: true });
    }
    setBusy(false);
    reload();
  };

  return (
    <>
      <AdminHeader title="Products"
        subtitle={value && typeof value === 'object' && value.meta
          ? `${value.meta.total} ${value.meta.total === 1 ? 'product' : 'products'}` : ' '}>
        <ExportButton what="products" />
        <Link href={`${BASE}/new`} className={primary}>
          <PlusIcon />
          <span>
            Add<span className="sr-only sm:not-sr-only"> product</span>
          </span>
        </Link>
      </AdminHeader>
      <SearchBar value={search} label="Name, brand or SKU" onSearch={(text) => router.push(listHref(text))} />

      {value === null ? (
        <div className="space-y-3" role="status" aria-label="Loading products">
          <div className="skeleton h-24 rounded-3xl" />
          <div className="skeleton h-24 rounded-3xl" />
        </div>
      ) : value === 'failed' || value === 'missing' ? (
        <StatusMessage title="We couldn’t load the products" text="Check your connection and try again.">
          <button type="button" onClick={reload} className={primary}>
            Try again
          </button>
        </StatusMessage>
      ) : !value.data.length ? (
        <StatusMessage title="No products found" text={search || page > 1 ? 'Nothing matches.' : 'Add your first product.'}>
          <Link href={search || page > 1 ? BASE : `${BASE}/new`} className={primary}>
            {search || page > 1 ? 'Show all products' : 'Add product'}
          </Link>
        </StatusMessage>
      ) : (
        <>
          <SelectToolbar selection={selection} all={value.data.map((p) => p._id)} onStart={() => setMessage(null)} />
          <ul className={list}>
            {value.data.map((product) => {
              const onSale = product.variants.filter((v) => v.isActive);
              const stock = onSale.reduce((n, v) => n + v.stock, 0);
              const { minPrice, maxPrice } = product;
              return (
                <li key={product._id}>
                  <SelectableRow selection={selection} id={product._id} href={`${BASE}/${product._id}`}
                    name={product.name} className={listRow}>
                    <span className={thumb}>
                      {product.images[0] && <Image src={product.images[0]} alt="" fill unoptimized className="object-cover" />}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="block font-semibold">{product.name}</span>
                      <span className="block text-sm text-base-content/70">
                        {product.category?.name ?? 'No category'} · {product.variants.length}{' '}
                        {product.variants.length === 1 ? 'variant' : 'variants'}
                      </span>
                      <span className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1">
                        <span className="mr-1 text-sm font-semibold tabular-nums">
                          {minPrice === null ? 'Nothing on sale' : formatPrice(minPrice)}
                          {minPrice !== null && maxPrice !== null && maxPrice > minPrice && ` – ${formatPrice(maxPrice)}`}
                        </span>
                        <Pill tone={stock ? 'good' : 'bad'}>{stock ? `${stock} in stock` : 'Sold out'}</Pill>
                        {!product.isActive && <Pill>Hidden</Pill>}
                      </span>
                    </span>
                    <ChevronIcon className="size-4 text-base-content/40" />
                  </SelectableRow>
                </li>
              );
            })}
          </ul>
          <BulkBar count={selection.ids.length}>
            <button type="button" disabled={busy} onClick={() => setVisibility(true)} className={small}>Show</button>
            <button type="button" disabled={busy} onClick={() => setVisibility(false)} className={primary}>Hide</button>
          </BulkBar>
          <Pager page={page} totalPages={value.meta?.totalPages} href={(p) => listHref(search, p)} />
        </>
      )}
      <Toast message={message} onClose={() => setMessage(null)} />
    </>
  );
}
