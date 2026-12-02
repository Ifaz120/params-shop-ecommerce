// The parts of the home page that need data from the API. They are async Server Components:
// the page shell is sent first, and each of these streams in when its data arrives.
import { connection } from 'next/server';
import Link from 'next/link';
import Reveal from '@/components/ui/Reveal';
import ProductCard from '@/components/product/ProductCard';
import { apiFetch } from '@/lib/api';
import { toPreview } from '@/lib/catalog';
import type { CategoryTreeNode } from '@/types/category';
import type { Product } from '@/types/product';
import CategoryGrid from './CategoryGrid';
import HeroStage from './HeroStage';

// null = the API couldn't be reached or answered with an error.
async function load<T>(path: string, query?: Record<string, string | number | boolean>) {
  await connection(); // fetch fresh on every request, never at build time
  try {
    return (await apiFetch<T>(path, { query })).data;
  } catch (error) {
    console.error(`Home page: ${path} failed`, error);
    return null;
  }
}

// Used by two sections; Next.js sends the identical request only once per page load.
const loadFeatured = () => load<Product[]>('/products', { featured: true, limit: 10 });

const Notice = ({ children }: { children: string }) => (
  <p className="rounded-3xl bg-base-200 p-8 text-base-content/70">{children}</p>
);

export async function Showcase() {
  const products = await loadFeatured();
  if (!products?.length) return null; // the sections below explain what happened
  return <HeroStage products={products.slice(0, 5).map(toPreview)} />;
}

export async function Categories() {
  const categories = await load<CategoryTreeNode[]>('/categories/tree');
  if (!categories) return <Notice>Categories could not be loaded. Refresh the page to try again.</Notice>;
  if (!categories.length) return <Notice>There are no categories yet.</Notice>;
  return <CategoryGrid categories={categories} />;
}

export async function FeaturedProducts() {
  const products = await loadFeatured();
  if (!products) return <Notice>Products could not be loaded. Refresh the page to try again.</Notice>;
  if (!products.length) {
    return (
      <Notice>No featured products yet.</Notice>
    );
  }
  return (
    // Phones and tablets: swipe sideways, edge to edge (-mx-4 cancels the page gutter). Wide screens: a grid.
    <div>
      <div className="-mx-4 grid scroll-px-4 snap-x snap-mandatory auto-cols-[62%] grid-flow-col gap-4 overflow-x-auto px-4 py-1 pointer-coarse:[scrollbar-width:none] sm:auto-cols-[31%] lg:mx-0 lg:grid-flow-row lg:grid-cols-5 lg:overflow-visible lg:px-1">
        {products.map((product, i) => (
          <Reveal key={product._id} from={i % 2 === 0 ? 'left' : 'right'} distance="60vw" delay={(i % 5) * 90} className="min-w-0 snap-start max-lg:[--rv-delay:0ms]!">
            <ProductCard product={toPreview(product)} />
          </Reveal>
        ))}
      </div>
      <Reveal as="p" className="mt-6 text-center">
        <Link href="/products" className="press btn btn-outline btn-primary rounded-full max-sm:w-full">
          See all products
        </Link>
      </Reveal>
    </div>
  );
}
