'use client';
// The showcase beside the headline: featured products that take turns, a colour to try, a link to each one.
// Client component because it remembers what you picked and moves on by itself.
//
// Layout: one square card. Every slide sits stacked in it; only the current one is visible, so switching is a
// crossfade (the new one also settles from a slight zoom). Name, price, colours and the link lie over the bottom of
// the photo on a dark gradient, so they are white in both themes. The thumbnails sit under the card.
//
// Auto-play: a new product every 5 s. It waits while the pointer or keyboard focus is on the showcase or the tab is
// hidden, stops for good once you choose something yourself, and never starts for people who ask for less motion.
import Link from 'next/link';
import { useEffect, useRef, useState, type CSSProperties } from 'react';
import ProductArt from '@/components/product/ProductArt';
import type { ProductPreview } from '@/lib/catalog';
import { formatPrice } from '@/lib/format';

const TINTS = ['var(--tint-gold)', 'var(--tint-blue)', 'var(--tint-rose)', 'var(--tint-green)'];
const AUTO_PLAY_MS = 5000;

export default function HeroStage({ products }: { products: ProductPreview[] }) {
  const [index, setIndex] = useState(0);
  const [colourName, setColourName] = useState<string | null>(null);
  const [paused, setPaused] = useState(false); // pointer or focus on the showcase
  const [chosen, setChosen] = useState(false); // the visitor picked something: auto-play stops for good

  const product = products[index];
  const colour = product.colours.find((c) => c.name === colourName) ?? product.colours[0];
  const root = useRef<HTMLDivElement>(null);

  // The glow behind the card lives in the hero section (app/page.tsx, .hero-card-glow), outside this component, so
  // nothing here can clip it. Each product tints it a little differently: this hands the section the current colour,
  // and the glow fades to it (700ms, see globals.css).
  useEffect(() => {
    const section = root.current?.closest('section');
    section?.style.setProperty('--glow-hue', `color-mix(in oklab, var(--color-accent) 65%, ${TINTS[index % TINTS.length]})`);
  }, [index]);

  useEffect(() => {
    if (paused || chosen || products.length < 2) return;
    if (window.matchMedia('(prefers-reduced-motion: reduce)').matches) return;
    const timer = window.setInterval(() => {
      if (document.hidden) return; // a background tab doesn't flip through products unseen
      setIndex((i) => (i + 1) % products.length);
      setColourName(null);
    }, AUTO_PLAY_MS);
    return () => window.clearInterval(timer);
  }, [paused, chosen, products.length]);

  const select = (next: number) => {
    setIndex(next);
    setColourName(null);
    setChosen(true);
  };

  return (
    <div
      ref={root}
      className="relative isolate"
      onPointerEnter={() => setPaused(true)}
      onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)}
      onBlur={(e) => !e.currentTarget.contains(e.relatedTarget) && setPaused(false)}
    >
      <div className="group relative mx-auto aspect-square w-full max-w-[34rem] overflow-hidden lg:max-w-[26rem] rounded-[2rem] border border-base-content/10 bg-base-content/5 shadow-xl shadow-base-content/5 backdrop-blur">
        {products.map((p, i) => {
          const active = i === index;
          const fill = active ? (colour?.hex ?? p.fill) : (p.colours[0]?.hex ?? p.fill);
          return (
            <div
              key={p.id}
              aria-hidden={!active}
              inert={!active}
              className={`absolute inset-0 transition-[opacity,scale] duration-700 ease-(--ease-hero) motion-reduce:transition-opacity ${
                active ? 'scale-100 opacity-100' : 'pointer-events-none scale-[1.04] opacity-0'
              }`}
              // Drawings (products without a photo) sit on their tint; photos cover it completely.
              style={{ backgroundColor: TINTS[i % TINTS.length] }}
            >
              {/* The zoom lives on its own layer, so it never fights the crossfade's scale. */}
              <div className={`absolute inset-0 transition-[scale] duration-500 ease-out group-hover:scale-105 motion-reduce:transition-none ${p.image ? '' : 'p-10 pb-28'}`}>
                <ProductArt art={p.art} image={p.image} alt={p.name} fill={fill} className="drop-shadow-lg"
                  sizes="(min-width: 1024px) 26rem, (min-width: 640px) 80vw, 100vw" eager={i === 0} />
              </div>
            </div>
          );
        })}

        {/* Over the bottom of the photo. Keyed by product so the text fades in with its slide. */}
        <div className="absolute inset-x-0 bottom-0 bg-linear-to-t from-black/75 via-black/40 to-transparent px-4 pt-20 pb-4 text-white sm:px-6 sm:pb-5">
          <div key={product.id} className="swap-in flex flex-wrap items-end justify-between gap-3">
            <div className="min-w-0 flex-1 basis-36">
              <h2 className="font-semibold leading-snug [text-shadow:0_1px_8px_rgb(0_0_0/0.4)]">{product.name}</h2>
              <p className="font-semibold tabular-nums text-white/90">
                {product.hasRange && 'From '}
                {formatPrice(product.price)}
              </p>
              {product.colours.length > 0 && (
                <div className="mt-2 flex flex-wrap gap-2.5" role="group" aria-label="Colour">
                  {product.colours.map((c) => (
                    <button
                      key={c.name}
                      type="button"
                      aria-label={c.name}
                      aria-pressed={c.name === colour?.name}
                      onClick={() => {
                        setColourName(c.name);
                        setChosen(true);
                      }}
                      className="press size-8 cursor-pointer rounded-full border border-white/50 aria-pressed:ring-2 aria-pressed:ring-white aria-pressed:ring-offset-2 aria-pressed:ring-offset-black/60 sm:size-7"
                      style={{ backgroundColor: c.hex }}
                    />
                  ))}
                </div>
              )}
            </div>
            <Link href={`/products/${product.slug}`} className="press btn btn-accent rounded-full">
              View product
            </Link>
          </div>
        </div>
      </div>

      <div data-intro="up" style={{ '--rv-delay': '450ms' } as CSSProperties}
        className="mt-4 flex justify-center gap-2.5" role="group" aria-label="Featured products">
        {products.map((p, i) => (
          <button
            key={p.id}
            type="button"
            aria-label={p.name}
            aria-pressed={i === index}
            onClick={() => select(i)}
            className="press relative aspect-square min-w-0 max-w-16 flex-1 cursor-pointer overflow-hidden rounded-xl bg-base-200 opacity-60 transition-opacity hover:opacity-90 aria-pressed:opacity-100 aria-pressed:ring-2 aria-pressed:ring-accent aria-pressed:ring-offset-2 aria-pressed:ring-offset-base-100"
          >
            <ProductArt art={p.art} image={p.image} fill={p.colours[0]?.hex ?? p.fill} sizes="64px" />
          </button>
        ))}
      </div>
    </div>
  );
}
