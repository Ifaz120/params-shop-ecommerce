// The filter panel (used in the desktop sidebar and in the phone sheet) and the chips
// showing what is switched on. Choosing a category or removing a chip is a plain link.
import Link from 'next/link';
import { formatPrice } from '@/lib/format';
import { productsHref, type Filters } from '@/lib/productSearch';
import type { CategoryTreeNode } from '@/types/category';
import { PriceForm, StockToggle } from './FilterControls';

const INDENT = ['pl-3', 'pl-7', 'pl-11']; // categories are at most 3 levels deep

function CategoryLinks({ nodes, filters, level }: { nodes: CategoryTreeNode[]; filters: Filters; level: number }) {
  return nodes.map((node) => (
    <li key={node._id}>
      <CategoryLink filters={filters} slug={node.slug} level={level}>
        {node.name}
      </CategoryLink>
      {node.children.length > 0 && (
        <ul>
          <CategoryLinks nodes={node.children} filters={filters} level={level + 1} />
        </ul>
      )}
    </li>
  ));
}

type CategoryLinkProps = { filters: Filters; slug?: string; level: number; children: string };

function CategoryLink({ filters, slug, level, children }: CategoryLinkProps) {
  const selected = filters.category === slug;
  return (
    <Link
      href={productsHref(filters, { category: slug })}
      scroll={false}
      aria-current={selected ? 'true' : undefined}
      className={`block rounded-xl py-1.5 pr-3 break-words pointer-coarse:py-2.5 ${INDENT[level]} ${
        selected ? 'bg-primary font-semibold text-primary-content' : 'hover:bg-base-200 active:bg-base-300/60'
      }`}
    >
      {children}
    </Link>
  );
}

const group = 'border-t border-base-300 py-5 first:border-t-0 first:pt-0';
const groupTitle = 'mb-2 text-sm font-bold';

export default function ProductFilters({ filters, categories }: { filters: Filters; categories: CategoryTreeNode[] }) {
  return (
    <div>
      <div className={group}>
        <h2 className={groupTitle}>Category</h2>
        <ul>
          <li>
            <CategoryLink filters={filters} level={0}>
              All products
            </CategoryLink>
          </li>
          <CategoryLinks nodes={categories} filters={filters} level={0} />
        </ul>
      </div>
      <div className={group}>
        <h2 className={groupTitle}>Price (৳)</h2>
        <PriceForm filters={filters} />
      </div>
      <div className={group}>
        <StockToggle filters={filters} />
      </div>
    </div>
  );
}

// "Clear all" keeps the chosen sort order: it is not a filter.
export const clearFiltersHref = (filters: Filters) => productsHref({ sort: filters.sort, page: 1 });

export const activeFilters = (filters: Filters, categoryName?: string) =>
  [
    filters.search && { label: `Search: ${filters.search}`, changes: { search: undefined } },
    filters.category && { label: categoryName ?? filters.category, changes: { category: undefined } },
    filters.minPrice !== undefined && { label: `From ${formatPrice(filters.minPrice)}`, changes: { minPrice: undefined } },
    filters.maxPrice !== undefined && { label: `Up to ${formatPrice(filters.maxPrice)}`, changes: { maxPrice: undefined } },
    filters.inStock && { label: 'In stock', changes: { inStock: undefined } },
  ].filter((item) => !!item);

export function ActiveFilters({ filters, categoryName }: { filters: Filters; categoryName?: string }) {
  const active = activeFilters(filters, categoryName);
  if (!active.length) return null;

  return (
    <div className="mb-4 flex flex-wrap items-center gap-2">
      {active.map(({ label, changes }) => (
        <Link key={label} href={productsHref(filters, changes)} scroll={false} aria-label={`Remove filter: ${label}`}
          className="press tap inline-flex max-w-full items-center rounded-full border border-base-300 bg-base-200 px-3 py-1 text-sm break-all">
          {label} ✕
        </Link>
      ))}
      <Link href={clearFiltersHref(filters)} scroll={false} className="link tap inline-flex items-center px-2 text-sm">
        Clear all
      </Link>
    </div>
  );
}
