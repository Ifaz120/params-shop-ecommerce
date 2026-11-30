'use client';
// /admin/products: every product, hidden ones included, newest first. Search by name, brand or SKU.
import Image from 'next/image';
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import StatusMessage from '@/components/checkout/StatusMessage';
import { useMyData } from '@/components/orders/useMyData';
import { formatPrice } from '@/lib/format';
import type { Product } from '@/types/product';
import { primary, small } from './formStyles';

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

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    router.push(listHref(String(new FormData(event.currentTarget).get('search') ?? '').trim()));
  };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Products</h1>
        <Link href={`${BASE}/new`} className="press btn btn-sm btn-primary rounded-full">
          Add product
        </Link>
      </div>

      <form key={search} onSubmit={submit} role="search" className="mb-4 flex gap-2">
        <input name="search" type="search" defaultValue={search} maxLength={100} aria-label="Name, brand or SKU"
          placeholder="Name, brand or SKU" className="input min-w-0 flex-1 rounded-full border-base-300 bg-base-200 text-base sm:max-w-sm" />
        <button type="submit" className={primary}>
          Search
        </button>
      </form>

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
          <p className="mb-3 text-sm text-base-content/70">
            {value.meta?.total} {value.meta?.total === 1 ? 'product' : 'products'}
          </p>
          <ul className="space-y-3">
            {value.data.map((product) => {
              const onSale = product.variants.filter((v) => v.isActive);
              const stock = onSale.reduce((n, v) => n + v.stock, 0);
              const { minPrice, maxPrice } = product;
              return (
                <li key={product._id}>
                  <Link href={`${BASE}/${product._id}`}
                    className="press flex items-center gap-3 rounded-3xl bg-base-200 p-3 break-words hover:bg-base-300/40 sm:gap-4 sm:p-4">
                    <div className="relative size-14 shrink-0 overflow-hidden rounded-xl bg-base-300">
                      {product.images[0] && <Image src={product.images[0]} alt="" fill unoptimized className="object-cover" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="font-semibold">{product.name}</p>
                      <p className="text-sm text-base-content/70">
                        {product.category?.name ?? 'No category'} · {product.variants.length}{' '}
                        {product.variants.length === 1 ? 'variant' : 'variants'}
                      </p>
                      <div className="mt-1 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm tabular-nums">
                        <span className="font-semibold">
                          {minPrice === null ? 'Nothing on sale' : formatPrice(minPrice)}
                          {minPrice !== null && maxPrice !== null && maxPrice > minPrice && ` – ${formatPrice(maxPrice)}`}
                        </span>
                        <span className={stock ? '' : 'text-error'}>{stock ? `${stock} in stock` : 'Sold out'}</span>
                        {!product.isActive && <span className="badge badge-sm badge-neutral h-auto py-0.5">Hidden</span>}
                      </div>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
          {(value.meta?.totalPages ?? 1) > 1 && (
            <nav aria-label="Pagination" className="mt-8 flex flex-wrap items-center justify-center gap-3">
              {page > 1 && (
                <Link href={listHref(search, page - 1)} className={small}>
                  Previous
                </Link>
              )}
              <span className="text-sm text-base-content/70">
                Page {page} of {value.meta?.totalPages}
              </span>
              {page < (value.meta?.totalPages ?? 1) && (
                <Link href={listHref(search, page + 1)} className={small}>
                  Next
                </Link>
              )}
            </nav>
          )}
        </>
      )}
    </>
  );
}
