// PRODUCTS LIST: /products?search=&category=&minPrice=&maxPrice=&inStock=&sort=&page=
// The URL is the only place the filters are stored, so refresh, Back and shared links just work.
import type { Metadata } from 'next';
import Link from 'next/link';
import { connection } from 'next/server';
import { Suspense } from 'react';
import Reveal from '@/components/ui/Reveal';
import { SearchForm, SortSelect } from '@/components/shop/FilterControls';
import FilterSheet from '@/components/shop/FilterSheet';
import ProductFilters, { ActiveFilters, activeFilters, clearFiltersHref } from '@/components/shop/ProductFilters';
import ProductResults, { gridClass, ProductCount } from '@/components/shop/ProductResults';
import { apiFetch } from '@/lib/api';
import { parseFilters, productsHref } from '@/lib/productSearch';
import type { CategoryTreeNode } from '@/types/category';

export const metadata: Metadata = { title: 'Shop' };

// With cacheComponents on, anything that depends on the request (the query string, live data)
// has to sit inside <Suspense>; the fallback is what shows while it loads.
export default function ProductsPage({ searchParams }: PageProps<'/products'>) {
  return (
    <Suspense fallback={<PageSkeleton />}>
      <Listing searchParams={searchParams} />
    </Suspense>
  );
}

async function loadCategories() {
  await connection();
  try {
    return (await apiFetch<CategoryTreeNode[]>('/categories/tree')).data;
  } catch (error) {
    console.error('Products page: could not load categories', error);
    return []; // the page still works without the category list
  }
}

// The chosen category and its parents, top first: [Clothing, T-shirts]. Empty when it isn't in the tree.
type Crumb = { name: string; slug: string };
const findPath = (nodes: CategoryTreeNode[], slug: string): Crumb[] => {
  for (const node of nodes) {
    if (node.slug === slug) return [{ name: node.name, slug: node.slug }];
    const below = findPath(node.children, slug);
    if (below.length) return [{ name: node.name, slug: node.slug }, ...below];
  }
  return [];
};

const crumbLink = 'rounded-sm transition-colors duration-200 ease-(--ease-out-strong) hover:text-base-content';

// Home / Shop / Clothing / T-shirts. The last one is the page you are on (not a link).
function Breadcrumb({ path }: { path: Crumb[] }) {
  const items = [{ name: 'Home', href: '/' }, { name: 'Shop', href: '/products' },
    ...path.map((crumb) => ({ name: crumb.name, href: `/products?category=${crumb.slug}` }))];
  return (
    <Reveal as="nav" from="left" aria-label="Breadcrumb" className="mb-2 text-sm text-base-content/60">
      <ol className="flex flex-wrap items-center gap-x-2 gap-y-1">
        {items.map((item, i) => {
          const last = i === items.length - 1;
          return (
            <li key={item.href} className="flex min-w-0 items-center gap-2 break-words">
              {i > 0 && <span aria-hidden="true">/</span>}
              {last ? (
                <span aria-current="page" className="font-medium text-base-content/80">{item.name}</span>
              ) : (
                <Link href={item.href} className={crumbLink}>{item.name}</Link>
              )}
            </li>
          );
        })}
      </ol>
    </Reveal>
  );
}

async function Listing({ searchParams }: Pick<PageProps<'/products'>, 'searchParams'>) {
  const filters = parseFilters(await searchParams);
  const categories = await loadCategories();
  const path = filters.category ? findPath(categories, filters.category) : [];
  const categoryName = path.at(-1)?.name;
  const panel = <ProductFilters filters={filters} categories={categories} />;
  // A new key = a new set of results: show the skeleton again while they load.
  const key = productsHref(filters, { page: filters.page });

  return (
    <>
      <Breadcrumb path={path} />
      {/* "Shoes · 3 products": the count streams in after the name (role=status: read out when the results change). */}
      <Reveal as="h1" from="left" className="font-display text-3xl font-bold tracking-tight break-words sm:text-4xl">
        {categoryName ?? 'All products'}
        <span role="status" className="text-xl font-semibold text-base-content/50 sm:text-2xl">
          <Suspense key={key} fallback={null}>
            <ProductCount filters={filters} />
          </Suspense>
        </span>
      </Reveal>

      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] items-start gap-10 min-[56rem]:grid-cols-[15rem_minmax(0,1fr)]">
        <Reveal as="aside" from="left" delay={100} aria-label="Filters"
          className="sticky top-20 max-h-[calc(100dvh-6rem)] overflow-y-auto overscroll-contain p-1 max-[56rem]:hidden">
          {panel}
        </Reveal>

        <section aria-label="Products">
          <Reveal className="mb-4 grid grid-cols-2 gap-3 min-[56rem]:grid-cols-[minmax(0,1fr)_15rem]">
            <div className="col-span-2 min-[56rem]:col-span-1">
              <SearchForm key={filters.search ?? ''} filters={filters} />
            </div>
            <div className="min-[56rem]:hidden">
              <FilterSheet
                activeCount={activeFilters(filters).length}
                footer={
                  <Link href={clearFiltersHref(filters)} scroll={false}
                    className="press btn rounded-full border-base-300 bg-base-200">
                    Clear all
                  </Link>
                }
              >
                {panel}
              </FilterSheet>
            </div>
            <SortSelect filters={filters} />
          </Reveal>

          <ActiveFilters filters={filters} categoryName={categoryName} />

          <Suspense key={key} fallback={<GridSkeleton />}>
            <ProductResults filters={filters} />
          </Suspense>
        </section>
      </div>
    </>
  );
}

function GridSkeleton() {
  return (
    <div className={gridClass} role="status" aria-label="Loading products">
      {Array.from({ length: 8 }, (_, i) => (
        <div key={i} className="skeleton aspect-[4/5] rounded-3xl" />
      ))}
    </div>
  );
}

function PageSkeleton() {
  return (
    <>
      <div className="mb-2 h-5" />
      <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">All products</h1>
      <div className="mt-6 grid grid-cols-[minmax(0,1fr)] items-start gap-10 min-[56rem]:grid-cols-[15rem_minmax(0,1fr)]">
        <div className="skeleton h-96 rounded-3xl max-[56rem]:hidden" />
        <GridSkeleton />
      </div>
    </>
  );
}
