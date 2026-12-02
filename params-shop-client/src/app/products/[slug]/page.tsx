// PRODUCT DETAILS: /products/<slug>. The server loads the product; ProductView makes it interactive.
import type { Metadata } from 'next';
import Link from 'next/link';
import { notFound } from 'next/navigation';
import { connection } from 'next/server';
import { cache, Suspense } from 'react';
import Reveal from '@/components/ui/Reveal';
import ProductView from '@/components/product/ProductView';
import { RetryButton } from '@/components/shop/FilterControls';
import { ApiError, apiFetch } from '@/lib/api';
import type { Product } from '@/types/product';

// The tab title and the page need the same product: cache() makes it one request.
// 'missing' = no such product (or hidden). null = the API could not be reached.
const loadProduct = cache(async (slug: string) => {
  await connection(); // price and stock must be fresh
  try {
    return (await apiFetch<Product>(`/products/${encodeURIComponent(slug)}`)).data;
  } catch (error) {
    if (error instanceof ApiError && error.status === 404) return 'missing';
    console.error(`Product page: could not load ${slug}`, error);
    return null;
  }
});

export async function generateMetadata({ params }: PageProps<'/products/[slug]'>): Promise<Metadata> {
  const product = await loadProduct((await params).slug);
  if (!product || product === 'missing') return { title: 'Product' };
  return { title: product.name, description: product.description.slice(0, 160) };
}

export default function ProductPage({ params, searchParams }: PageProps<'/products/[slug]'>) {
  return (
    <Suspense fallback={<Skeleton />}>
      <Details params={params} searchParams={searchParams} />
    </Suspense>
  );
}

async function Details({ params, searchParams }: PageProps<'/products/[slug]'>) {
  const { slug } = await params;
  const { variant } = await searchParams; // set when you come back from signing in
  const product = await loadProduct(slug);

  if (product === 'missing') notFound();
  if (!product) {
    return (
      <div className="rounded-3xl bg-base-200 px-6 py-12 text-center">
        <h1 className="font-display text-xl font-bold">We couldn’t load this product</h1>
        <p className="mt-1 mb-5 text-base-content/70">Check your connection and try again.</p>
        <RetryButton />
      </div>
    );
  }

  return (
    <>
      <Reveal as="nav" aria-label="Breadcrumb" className="breadcrumbs mb-4 max-w-full text-sm text-base-content/70">
        <ul>
          <li>
            <Link href="/products" className="tap">Shop</Link>
          </li>
          <li>
            <Link href={`/products?category=${product.category.slug}`} className="tap">{product.category.name}</Link>
          </li>
        </ul>
      </Reveal>
      <ProductView key={product._id} product={product}
        wantedVariant={typeof variant === 'string' ? variant : undefined} />
    </>
  );
}

function Skeleton() {
  return (
    <div className="grid gap-8 md:grid-cols-2" role="status" aria-label="Loading product">
      <div className="skeleton mx-auto aspect-square w-full max-w-xl rounded-3xl" />
      <div className="skeleton h-96 rounded-3xl" />
    </div>
  );
}
