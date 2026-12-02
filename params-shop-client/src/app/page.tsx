// HOME PAGE: headline + showcase, reasons to shop, categories, featured products, closing call to action.
// The headline is static; the three data sections stream in behind skeleton placeholders.
// Everything arrives with an entrance (components/ui/Reveal.tsx): the hero from both sides, the rest as you scroll.
import Link from 'next/link';
import { Suspense } from 'react';
import Highlights from '@/components/home/Highlights';
import { Categories, FeaturedProducts, Showcase } from '@/components/home/HomeSections';
import Reveal from '@/components/ui/Reveal';

const Skeleton = ({ className }: { className: string }) => <div className={`skeleton rounded-3xl ${className}`} />;

const heading = 'mb-6 font-display text-2xl font-bold tracking-tight sm:text-3xl';

export default function HomePage() {
  return (
    <div className="space-y-14 sm:space-y-20">
      {/* `isolate` keeps the glow behind the hero's own content and nowhere else. */}
      <section className="relative isolate grid grid-cols-[minmax(0,1fr)] items-center gap-6 sm:gap-8 lg:grid-cols-[minmax(0,5fr)_minmax(0,7fr)] lg:gap-10">
        {/* Starts where the navbar ends and fades in over its first 6rem (mask), so the glow never shows a cut line at the navbar. */}
        <div aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-8 bottom-0 -z-10 [mask-image:linear-gradient(to_bottom,transparent,black_6rem)]">
          <div className="hero-glow glow-primary absolute -top-8 left-0 size-[26rem] sm:-top-12 sm:size-[32rem]" />
          <div className="hero-glow glow-accent absolute right-4 bottom-0 size-72 [animation-delay:-7s] sm:right-8 sm:size-[28rem]" />
        </div>

        <div>
          <Reveal intro as="h1" from="left" distance="95vw"
            className="font-display text-4xl leading-[1.06] font-bold tracking-tight text-balance sm:text-5xl xl:text-6xl">
            Clothes, shoes, watches and everyday things.
          </Reveal>
          <Reveal intro as="p" from="left" distance="95vw" delay={160} className="mt-3 mb-5 max-w-md text-base sm:mt-5 sm:mb-8 sm:text-lg text-base-content/70">
            Pick your size and colour, then pay when it reaches your door.
          </Reveal>
          <Reveal intro from="left" distance="95vw" delay={320}>
            <Link href="/products" className="press btn btn-accent btn-lg rounded-full max-sm:w-full">
              Shop all products
            </Link>
          </Reveal>
          <Reveal intro as="p" from="left" distance="95vw" delay={480} className="mt-3 text-sm text-base-content/70 max-sm:text-center sm:mt-4">
            Cash on delivery, inside and outside Dhaka.
          </Reveal>
        </div>
        <Reveal intro from="right" distance="95vw" delay={200}>
          <Suspense fallback={<Skeleton className="h-[35rem] sm:h-[34rem]" />}>
            <Showcase />
          </Suspense>
        </Reveal>
      </section>

      <Highlights />

      <section>
        <Reveal as="h2" from="left" distance="60vw" className={heading}>Shop by category</Reveal>
        <Suspense fallback={<Skeleton className="h-[27rem]" />}>
          <Categories />
        </Suspense>
      </section>

      <section>
        <Reveal as="h2" from="right" distance="60vw" className={heading}>Featured products</Reveal>
        <Suspense fallback={<Skeleton className="h-80" />}>
          <FeaturedProducts />
        </Suspense>
      </section>

      <Reveal as="section" from="zoom"
        className="rounded-[2rem] bg-linear-to-br from-primary to-primary/70 px-6 py-12 text-center text-primary-content sm:py-16">
        <h2 className="mx-auto max-w-xl font-display text-3xl font-bold tracking-tight text-balance sm:text-4xl">
          Find something you will use every day.
        </h2>
        <p className="mx-auto mt-3 mb-6 max-w-md text-primary-content/80">Browse the whole shop and pay when it reaches your door.</p>
        <Link href="/products" className="press btn btn-accent btn-lg rounded-full max-sm:w-full">
          Start shopping
        </Link>
      </Reveal>
    </div>
  );
}
