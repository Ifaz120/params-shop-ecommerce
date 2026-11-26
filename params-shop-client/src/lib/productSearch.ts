// The filters of /products live in the URL. This file is the only place that knows how to
// read them from it, write them back, and turn them into the API's query.
// No server-only or browser-only code, so Server and Client Components can both use it.
import type { ProductQuery, ProductSort } from '@/types/product';

export const PRODUCTS_PER_PAGE = 12;

export const SORT_OPTIONS: { value: ProductSort; label: string }[] = [
  { value: 'newest', label: 'Newest' },
  { value: 'price', label: 'Price: low to high' },
  { value: '-price', label: 'Price: high to low' },
  { value: 'name', label: 'Name: A to Z' },
];

export type Filters = {
  search?: string;
  category?: string; // category slug
  minPrice?: number;
  maxPrice?: number;
  inStock?: boolean;
  sort: ProductSort;
  page: number;
};

type RawParams = Record<string, string | string[] | undefined>;

const first = (value: string | string[] | undefined) => (Array.isArray(value) ? value[0] : value)?.trim() || undefined;

// Whole, non-negative numbers only.
const wholeNumber = (value?: string) => (value && /^\d{1,9}$/.test(value) ? Number(value) : undefined);

// Anyone can type anything into the address bar, and the API answers 400 to invalid values.
// So anything we don't understand is dropped here instead of breaking the page.
export const parseFilters = (params: RawParams): Filters => ({
  search: first(params.search)?.slice(0, 100),
  category: first(params.category),
  minPrice: wholeNumber(first(params.minPrice)),
  maxPrice: wholeNumber(first(params.maxPrice)),
  inStock: first(params.inStock) === 'true' || undefined,
  sort: SORT_OPTIONS.find((o) => o.value === first(params.sort))?.value ?? 'newest',
  page: Math.max(1, wholeNumber(first(params.page)) ?? 1),
});

// The link for "the current filters, with these changes".
// Any change goes back to page 1, unless the change IS the page.
export const productsHref = (filters: Filters, changes: Partial<Filters> = {}) => {
  const next = { ...filters, page: 1, ...changes };
  const params = new URLSearchParams();
  if (next.search) params.set('search', next.search);
  if (next.category) params.set('category', next.category);
  if (next.minPrice !== undefined) params.set('minPrice', String(next.minPrice));
  if (next.maxPrice !== undefined) params.set('maxPrice', String(next.maxPrice));
  if (next.inStock) params.set('inStock', 'true');
  if (next.sort !== 'newest') params.set('sort', next.sort); // defaults stay out of the URL
  if (next.page > 1) params.set('page', String(next.page));
  const query = params.toString();
  return query ? `/products?${query}` : '/products';
};

export const toApiQuery = (filters: Filters): ProductQuery => ({ ...filters, limit: PRODUCTS_PER_PAGE });
