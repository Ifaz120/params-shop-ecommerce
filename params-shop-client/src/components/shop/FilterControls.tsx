'use client';
// The controls that need the browser. The URL is the only real store of the filters: each control
// navigates to a new URL, and the server renders the page for it.
//
// What is being typed (search text, min / max price) is kept in state only until it is applied. When the URL
// changes from elsewhere (Back button, a filter chip, "Clear all") the fields follow it: the search field through
// a `key` given by the page, the price fields through an effect.
import { useRouter } from 'next/navigation';
import { ChevronDown, Search, X } from 'lucide-react';
import { useCallback, useEffect, useRef, useState, useTransition, type FormEvent, type KeyboardEvent } from 'react';
import { parseFilters, productsHref, SORT_OPTIONS, type Filters } from '@/lib/productSearch';

function useGoTo(filters: Filters) {
  const router = useRouter();
  const href = productsHref(filters); // a string: stays the same between renders while the filters do
  // eslint-disable-next-line react-hooks/exhaustive-deps -- `href` stands for `filters`
  return useCallback((changes: Partial<Filters>) => router.push(productsHref(filters, changes), { scroll: false }), [router, href]);
}

// What was typed, read and cleaned the same way as the URL.
const typed = (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  return parseFilters(Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>);
};

// The search field: a magnifier on the left, a clear (X) button on the right once there is text.
// Its text lives in state; the page gives it a `key` from the URL, so it starts again when the search changes elsewhere.
export function SearchForm({ filters }: { filters: Filters }) {
  const goTo = useGoTo(filters);
  const [text, setText] = useState(filters.search ?? '');
  const input = useRef<HTMLInputElement>(null);
  const clear = () => {
    setText('');
    input.current?.focus();
    if (filters.search) goTo({ search: undefined });
  };
  return (
    <form role="search" action="/products" onSubmit={(e) => goTo({ search: typed(e).search })} className="relative w-full">
      <Search aria-hidden="true" className="pointer-events-none absolute top-1/2 left-4 z-10 size-5 -translate-y-1/2 text-base-content/50" />
      <input
        ref={input}
        type="search"
        enterKeyHint="search"
        name="search"
        value={text}
        onChange={(e) => setText(e.target.value)}
        maxLength={100}
        placeholder="Search by name, brand or tag"
        aria-label="Search products"
        // The browser's own clear button is hidden: ours replaces it.
        className={`${field} pr-12 pl-11 [&::-webkit-search-cancel-button]:appearance-none`}
      />
      {text && (
        <button type="button" onClick={clear} aria-label="Clear search"
          className="press tap btn btn-ghost btn-circle btn-sm absolute top-1/2 right-2 -translate-y-1/2">
          <X aria-hidden="true" className="size-4" />
        </button>
      )}
    </form>
  );
}

// Search and sort share one look: large, pill-shaped, base-200 with a base-300 edge.
const field = 'input input-lg w-full rounded-full border-base-300 bg-base-200 text-base';

const priceInput = 'input w-full min-w-0 rounded-full border-base-300 bg-base-200 text-base';
const PRICE_DELAY_MS = 500;
const toPrice = (value: string) => (/^\d{1,9}$/.test(value) ? Number(value) : undefined);

// Min / max apply by themselves half a second after typing stops (Enter applies at once). The URL stays the only
// place the filter is stored. A min above the max is not sent: a hint says why.
export function PriceForm({ filters }: { filters: Filters }) {
  const goTo = useGoTo(filters);
  const form = useRef<HTMLDivElement>(null);
  const [min, setMin] = useState(filters.minPrice?.toString() ?? '');
  const [max, setMax] = useState(filters.maxPrice?.toString() ?? '');

  // The URL changed from elsewhere (a preset, a chip, Back): show it, unless the visitor is typing in these fields.
  useEffect(() => {
    if (form.current?.contains(document.activeElement)) return;
    setMin(filters.minPrice?.toString() ?? '');
    setMax(filters.maxPrice?.toString() ?? '');
  }, [filters.minPrice, filters.maxPrice]);

  const minPrice = toPrice(min);
  const maxPrice = toPrice(max);
  const backwards = minPrice !== undefined && maxPrice !== undefined && minPrice > maxPrice;
  const changed = minPrice !== filters.minPrice || maxPrice !== filters.maxPrice;

  const apply = () => {
    if (changed && !backwards) goTo({ minPrice, maxPrice });
  };

  useEffect(() => {
    if (!changed || backwards) return;
    const timer = window.setTimeout(() => goTo({ minPrice, maxPrice }), PRICE_DELAY_MS);
    return () => window.clearTimeout(timer);
  }, [minPrice, maxPrice, changed, backwards, goTo]);

  const onKeyDown = (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter') {
      e.preventDefault();
      apply();
    }
  };

  return (
    <div ref={form}>
      <div className="grid grid-cols-2 gap-2">
        <input name="minPrice" type="number" min="0" step="1" inputMode="numeric" placeholder="Min" aria-label="Minimum price"
          value={min} onChange={(e) => setMin(e.target.value)} onKeyDown={onKeyDown} aria-invalid={backwards || undefined}
          className={priceInput} />
        <input name="maxPrice" type="number" min="0" step="1" inputMode="numeric" placeholder="Max" aria-label="Maximum price"
          value={max} onChange={(e) => setMax(e.target.value)} onKeyDown={onKeyDown} aria-invalid={backwards || undefined}
          className={priceInput} />
      </div>
      {backwards && (
        <p className="mt-2 text-sm text-error" role="alert">
          The minimum is higher than the maximum.
        </p>
      )}
    </div>
  );
}

export function StockToggle({ filters }: { filters: Filters }) {
  const goTo = useGoTo(filters);
  return (
    <label className="tap flex cursor-pointer items-center gap-3">
      <input
        key={String(filters.inStock)}
        type="checkbox"
        defaultChecked={filters.inStock}
        onChange={(e) => goTo({ inStock: e.target.checked || undefined })}
        className="checkbox checkbox-primary checkbox-sm"
      />
      In stock only
    </label>
  );
}

// A native select (keyboard, phone pickers and screen readers for free), dressed like the search field:
// `input` gives the same height and edge, and a lucide chevron replaces the browser's arrow.
export function SortSelect({ filters }: { filters: Filters }) {
  const goTo = useGoTo(filters);
  return (
    <div className="relative">
      <select
        key={filters.sort}
        defaultValue={filters.sort}
        onChange={(e) => goTo({ sort: e.target.value as Filters['sort'] })}
        aria-label="Sort"
        className={`${field} cursor-pointer appearance-none pr-11`}
      >
        {SORT_OPTIONS.map((option) => (
          <option key={option.value} value={option.value}>
            {option.label}
          </option>
        ))}
      </select>
      <ChevronDown aria-hidden="true" className="pointer-events-none absolute top-1/2 right-4 size-5 -translate-y-1/2 text-base-content/60" />
    </div>
  );
}

// Asks the server to render the page again (used when the API could not be reached).
export function RetryButton() {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <button type="button" disabled={pending} onClick={() => startTransition(() => router.refresh())}
      className="press btn btn-primary rounded-full">
      {pending ? 'Trying…' : 'Try again'}
    </button>
  );
}
