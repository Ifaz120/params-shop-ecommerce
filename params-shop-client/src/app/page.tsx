// HOME PAGE: headline + showcase, categories, featured products.
// The headline is static; the three data sections stream in behind skeleton placeholders.
import Link from 'next/link';
import { Suspense } from 'react';
import { Categories, FeaturedProducts, Showcase } from '@/components/home/HomeSections';

const Skeleton = ({ className }: { className: string }) => <div className={`skeleton rounded-3xl ${className}`} />;

const heading = 'mb-6 font-display text-2xl font-bold tracking-tight sm:text-3xl';

export default function HomePage() {
  return (
    <div className="space-y-20">
      <section className="grid grid-cols-[minmax(0,1fr)] items-center gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-10">
        <div>
          <h1 className="font-display text-4xl leading-[1.06] font-bold tracking-tight text-balance sm:text-5xl xl:text-6xl">
            Clothes, shoes, watches and everyday things.
          </h1>
          <p className="mt-5 mb-8 max-w-md text-lg text-base-content/70">
            Pick your size and colour, then pay when it reaches your door.
          </p>
          <Link href="/products" className="press btn btn-accent btn-lg rounded-full">
            Shop all products
          </Link>
          <p className="mt-4 text-sm text-base-content/70">Cash on delivery, inside and outside Dhaka.</p>
        </div>
        <Suspense fallback={<Skeleton className="h-[34rem]" />}>
          <Showcase />
        </Suspense>
      </section>

      <section>
        <h2 className={heading}>Shop by category</h2>
        <Suspense fallback={<Skeleton className="h-[27rem]" />}>
          <Categories />
        </Suspense>
      </section>

      <section>
        <h2 className={heading}>Featured products</h2>
        <Suspense fallback={<Skeleton className="h-80" />}>
          <FeaturedProducts />
        </Suspense>
      </section>
    </div>
  );
}
