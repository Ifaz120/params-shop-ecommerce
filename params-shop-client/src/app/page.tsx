// HOME PAGE: headline + showcase, reasons to shop, categories, featured products, closing call to action.
// The headline is static; the three data sections stream in behind skeleton placeholders.
// Everything arrives with an entrance (components/ui/Reveal.tsx): the hero from both sides, line by line, the rest as you scroll.
// Phones: the headline block fills the first screen on its own (like most shop landing pages) and rises out of a blur;
// the showcase starts below it and rises when you scroll to it. Wider screens keep headline and showcase side by side.
import Link from 'next/link';
import { ArrowDown, ArrowLeftRight, ChevronDown, Smartphone, Truck } from 'lucide-react';
import { Suspense } from 'react';
import Highlights from '@/components/home/Highlights';
import { Categories, FeaturedProducts, Showcase } from '@/components/home/HomeSections';
import Reveal from '@/components/ui/Reveal';

const Skeleton = ({ className }: { className: string }) => <div className={`skeleton rounded-3xl ${className}`} />;

// "things." in the amber accent (.hero-accent: a deeper amber on the light theme, so it stays readable).
const HEADLINE = [
  'Clothes, shoes,',
  'watches and',
  <>
    everyday <span className="hero-accent">things.</span>
  </>,
];

// Different from the "why shop here" cards right below, so the page doesn't say the same thing twice.
const BADGES = [
  { Icon: Truck, text: 'Delivery in 2–5 days' },
  { Icon: Smartphone, text: 'bKash & Nagad accepted' },
  { Icon: ArrowLeftRight, text: 'Easy size exchange' },
];

const heading = 'mb-6 font-display text-2xl font-bold tracking-tight sm:text-3xl';

export default function HomePage() {
  return (
    <div className="space-y-14 sm:space-y-20">
      {/* `isolate` keeps the glow behind the hero's own content and nowhere else. */}
      <section className="relative isolate grid overflow-x-clip grid-cols-[minmax(0,1fr)] items-center gap-6 sm:gap-8 lg:-mt-4 lg:grid-cols-[minmax(0,6fr)_minmax(0,5fr)] lg:gap-12">
        {/* Starts where the navbar ends and fades in over its first 6rem (mask), so the glow never shows a cut line at the navbar. */}
        <div aria-hidden="true"
          className="pointer-events-none absolute inset-x-0 -top-8 bottom-0 -z-10 [mask-image:linear-gradient(to_bottom,transparent,black_6rem)]">
          <div className="hero-glow glow-primary absolute -top-8 left-0 size-[26rem] sm:-top-12 sm:size-[32rem]" />
          <div className="hero-glow glow-accent absolute right-4 bottom-0 size-72 [animation-delay:-7s] sm:right-8 sm:size-[28rem]" />
        </div>

        {/* Phones: as tall as the screen under the navbar (4rem) and the page's top padding (2rem); `svh` = the height with
            the browser bars showing, so nothing hides behind them. Content centred, a little above the middle (pb).
            `short:` (globals.css) = a phone with a short screen: smaller type and gaps so it all fits the first screen.
            Wider screens: everything arrives from the left, one after another (left column) / from the right (card). */}
        <div className="relative max-sm:flex max-sm:min-h-[calc(100svh-6rem)] max-sm:flex-col max-sm:justify-center max-sm:pb-14 short:pb-11">
          {/* One Reveal per line, so the lines arrive one after another. */}
          <h1 className="font-display text-[2.75rem] leading-[1.04] font-bold short:text-[2.25rem] tracking-tight text-balance sm:text-5xl xl:text-6xl">
            {HEADLINE.map((line, i) => (
              <Reveal key={i} intro phone="rise" as="span" from="left" distance="40px" delay={i * 90} className="block">
                {line}
              </Reveal>
            ))}
          </h1>
          <Reveal intro phone="rise" as="p" from="left" distance="40px" delay={300} className="mt-4 mb-7 max-w-md text-lg sm:mt-5 sm:mb-8 text-base-content/70 short:mt-3 short:mb-5 short:text-base">
            Pick your size and colour, then pay when it reaches your door.
          </Reveal>
          <Reveal intro phone="rise" from="left" distance="40px" delay={400} className="flex flex-wrap gap-3 short:gap-2">
            <Link href="/products" className="press hero-cta btn btn-accent btn-lg rounded-full max-sm:w-full short:btn-md short:text-base">
              Shop all products
            </Link>
            <a href="#categories" className="press group btn btn-ghost btn-lg rounded-full border-base-content/20 max-sm:w-full short:btn-md short:text-base">
              Browse categories
              <ArrowDown aria-hidden="true" className="size-5 transition-transform duration-300 motion-safe:mouse:group-hover:translate-y-0.5" />
            </a>
          </Reveal>
          {/* Phones: one badge per line, as a block centred under the buttons with the icons lined up on the left. */}
          <Reveal intro phone="rise" as="ul" from="left" distance="40px" delay={500} aria-label="Why shop here"
            className="mt-6 flex flex-wrap gap-x-5 gap-y-2 text-sm text-base-content/70 max-sm:mx-auto max-sm:w-fit max-sm:flex-col short:mt-4 short:gap-y-1">
            {BADGES.map(({ Icon, text }) => (
              <li key={text} className="flex items-center gap-1.5">
                <Icon aria-hidden="true" className="size-[18px] shrink-0 text-accent" strokeWidth={2} />
                {text}
              </li>
            ))}
          </Reveal>
          {/* Phones only: a quiet hint that there is more below. */}
          <Reveal intro phone="rise" from="up" delay={900} aria-hidden="true"
            className="absolute inset-x-0 bottom-3 flex flex-col items-center gap-1 text-xs text-base-content/50 sm:hidden">
            Scroll
            <ChevronDown className="scroll-hint size-5" />
          </Reveal>
        </div>
        {/* Glow behind the product card: a direct child of the section (which clips sideways only). `absolute` + a grid
            cell = positioned over the card's cell without taking any space, so the layout is exactly as without it.
            Desktop: ~1.4x the card, centred on card + thumbnails (its top stays clear of the see-through navbar).
            Phones: as wide as the card, taller instead. Look and colour: .hero-card-glow in globals.css (colour set by HeroStage). */}
        <div aria-hidden="true"
          className="hero-card-glow pointer-events-none absolute top-1/2 left-1/2 -z-10 aspect-[10/13] w-full max-w-[34rem] -translate-1/2 max-lg:col-start-1 max-lg:row-start-2 lg:col-start-2 lg:row-start-1 lg:aspect-square lg:w-[36.5rem] lg:max-w-none" />
        <Reveal intro phone="scroll" from="right" distance="40px" delay={150}>
          <Suspense fallback={<Skeleton className="mx-auto aspect-square w-full max-w-[34rem] lg:max-w-[26rem]" />}>
            <Showcase />
          </Suspense>
        </Reveal>
      </section>

      <Highlights />

      {/* Target of the hero's "Browse categories"; scroll-mt keeps the heading clear of the sticky navbar. */}
      <section id="categories" className="scroll-mt-24">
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
