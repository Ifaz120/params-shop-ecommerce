'use client';
// The controls that need the browser. None of them keeps the filters in state:
// each one just navigates to a new URL, and the server renders the page for it.
//
// Inputs are uncontrolled (defaultValue) and given a `key`, so they refresh when the URL
// changes from elsewhere: Back button, removing a filter chip, "Clear all".
import { useRouter } from 'next/navigation';
import { useTransition, type FormEvent } from 'react';
import { parseFilters, productsHref, SORT_OPTIONS, type Filters } from '@/lib/productSearch';

function useGoTo(filters: Filters) {
  const router = useRouter();
  return (changes: Partial<Filters>) => router.push(productsHref(filters, changes), { scroll: false });
}

// What was typed, read and cleaned the same way as the URL.
const typed = (event: FormEvent<HTMLFormElement>) => {
  event.preventDefault();
  return parseFilters(Object.fromEntries(new FormData(event.currentTarget)) as Record<string, string>);
};

export function SearchForm({ filters }: { filters: Filters }) {
  const goTo = useGoTo(filters);
  return (
    <form role="search" action="/products" onSubmit={(e) => goTo({ search: typed(e).search })} className="w-full">
      <input
        key={filters.search ?? ''}
        type="search"
        enterKeyHint="search"
        name="search"
        defaultValue={filters.search}
        maxLength={100}
        placeholder="Search by name, brand or tag"
        aria-label="Search products"
        className="input input-lg w-full rounded-full border-base-300 bg-base-200 text-base"
      />
    </form>
  );
}

const priceInput = 'input w-full min-w-0 rounded-full border-base-300 bg-base-200 text-base';

export function PriceForm({ filters }: { filters: Filters }) {
  const goTo = useGoTo(filters);
  return (
    <form
      key={`${filters.minPrice}-${filters.maxPrice}`}
      action="/products"
      onSubmit={(e) => {
        const { minPrice, maxPrice } = typed(e);
        goTo({ minPrice, maxPrice });
      }}
      className="grid grid-cols-[minmax(0,1fr)_minmax(0,1fr)_auto] gap-2"
    >
      <input name="minPrice" type="number" min="0" step="1" inputMode="numeric" placeholder="Min"
        aria-label="Minimum price" defaultValue={filters.minPrice} className={priceInput} />
      <input name="maxPrice" type="number" min="0" step="1" inputMode="numeric" placeholder="Max"
        aria-label="Maximum price" defaultValue={filters.maxPrice} className={priceInput} />
      <button type="submit" className="press btn rounded-full border-base-300 bg-base-200">
        Go
      </button>
    </form>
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

export function SortSelect({ filters }: { filters: Filters }) {
  const goTo = useGoTo(filters);
  return (
    <select
      key={filters.sort}
      defaultValue={filters.sort}
      onChange={(e) => goTo({ sort: e.target.value as Filters['sort'] })}
      aria-label="Sort"
      className="select select-lg w-full rounded-full border-base-300 bg-base-200 text-base"
    >
      {SORT_OPTIONS.map((option) => (
        <option key={option.value} value={option.value}>
          {option.label}
        </option>
      ))}
    </select>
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
