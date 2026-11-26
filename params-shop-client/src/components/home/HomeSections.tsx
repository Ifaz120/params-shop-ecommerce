// The parts of the home page that need data from the API. They are async Server Components:
// the page shell is sent first, and each of these streams in when its data arrives.
import { connection } from 'next/server';
import Link from 'next/link';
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
    // Phones: swipe sideways. Larger screens: a grid.
    <div className="reveal">
      <div className="grid snap-x snap-mandatory auto-cols-[62%] grid-flow-col gap-4 overflow-x-auto p-1 sm:grid-flow-row sm:grid-cols-3 sm:overflow-visible lg:grid-cols-5">
        {products.map((product) => (
          <ProductCard key={product._id} product={toPreview(product)} />
        ))}
      </div>
      <p className="mt-6 text-center">
        <Link href="/products" className="link link-primary font-semibold">
          See all products
        </Link>
      </p>
    </div>
  );
}
