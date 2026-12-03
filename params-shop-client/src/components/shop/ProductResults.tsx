// The data part of /products: the count, the grid, the page buttons and the empty/error states.
import Link from 'next/link';
import { connection } from 'next/server';
import { cache, type ReactNode } from 'react';
import Reveal from '@/components/ui/Reveal';
import ProductCard from '@/components/product/ProductCard';
import { apiFetch, buildQueryString } from '@/lib/api';
import { toPreview } from '@/lib/catalog';
import { productsHref, toApiQuery, type Filters } from '@/lib/productSearch';
import type { Product } from '@/types/product';
import { RetryButton } from './FilterControls';
import { activeFilters, clearFiltersHref } from './ProductFilters';

// The heading's count and the grid need the same answer: cache() makes it one request.
// null = the API couldn't be reached or answered with an error.
const request = cache(async (query: string) => {
  await connection(); // fetch fresh on every request, never at build time
  try {
    return await apiFetch<Product[]>(`/products${query}`);
  } catch (error) {
    console.error('Products page: could not load products', error);
    return null;
  }
});

const load = (filters: Filters) => request(buildQueryString(toApiQuery(filters)));

export async function ProductCount({ filters }: { filters: Filters }) {
  const result = await load(filters);
  if (!result) return null;
  const total = result.meta?.total ?? 0;
  return ` · ${total} ${total === 1 ? 'product' : 'products'}`;
}

export const gridClass = 'grid grid-cols-2 gap-x-4 gap-y-8 min-[44rem]:grid-cols-3 min-[72rem]:grid-cols-4';

function Message({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <Reveal className="rounded-3xl bg-base-200 px-6 py-12 text-center">
      <h2 className="font-display text-xl font-bold">{title}</h2>
      <p className="mt-1 mb-5 text-base-content/70">{text}</p>
      {children}
    </Reveal>
  );
}

export default async function ProductResults({ filters }: { filters: Filters }) {
  const result = await load(filters);

  if (!result) {
    return (
      <Message title="We couldn’t load the products" text="Check your connection and try again.">
        <RetryButton />
      </Message>
    );
  }

  const { data: products, meta } = result;

  if (!products.length) {
    // e.g. an old link to page 3 when there are only 2 pages now
    if (meta?.total) {
      return (
        <Message title="Nothing on this page" text="There are fewer products than that.">
          <Link href={productsHref(filters)} className="press btn btn-primary rounded-full">
            Go to the first page
          </Link>
        </Message>
      );
    }
    return activeFilters(filters).length ? (
      <Message title="No products match your filters" text="Try a different search or remove a filter.">
        <Link href={clearFiltersHref(filters)} className="press btn btn-accent rounded-full">
          Clear filters
        </Link>
      </Message>
    ) : (
      <Message title="No products yet" text="Please check back soon.">
        <Link href="/" className="press btn btn-primary rounded-full">
          Back to home
        </Link>
      </Message>
    );
  }

  return (
    <>
      <ul className={gridClass}>
        {products.map((product, i) => (
          <Reveal as="li" key={product._id} delay={(i % 4) * 70} className="min-w-0 break-words">
            <ProductCard product={toPreview(product)} />
          </Reveal>
        ))}
      </ul>
      <Pagination filters={filters} totalPages={meta?.totalPages ?? 1} />
    </>
  );
}

const pageButton = 'press btn min-w-11 rounded-full border-base-300 bg-base-200';

function Pagination({ filters, totalPages }: { filters: Filters; totalPages: number }) {
  if (totalPages < 2) return null;
  const current = filters.page;

  // First, last, and the neighbours of the current page. A gap in the numbers shows "…".
  const pages = Array.from({ length: totalPages }, (_, i) => i + 1).filter(
    (page) => page === 1 || page === totalPages || Math.abs(page - current) <= 1,
  );

  const step = (label: string, page: number) =>
    page < 1 || page > totalPages ? (
      <span className={`${pageButton} btn-disabled`} aria-disabled="true">
        {label}
      </span>
    ) : (
      <Link href={productsHref(filters, { page })} className={pageButton}>
        {label}
      </Link>
    );

  return (
    <nav aria-label="Pagination" className="mt-12 flex flex-wrap items-center justify-center gap-2">
      {step('Previous', current - 1)}
      {pages.map((page, i) => (
        <span key={page} className="contents">
          {i > 0 && page - pages[i - 1] > 1 && <span aria-hidden="true">…</span>}
          <Link
            href={productsHref(filters, { page })}
            aria-current={page === current ? 'page' : undefined}
            className={page === current ? 'press btn btn-primary min-w-11 rounded-full' : pageButton}
          >
            {page}
          </Link>
        </span>
      ))}
      {step('Next', current + 1)}
    </nav>
  );
}
