'use client';
// The showcase beside the headline: pick a featured product, then a colour.
// Client component because it remembers what you picked.
//
// Layout rule: drawing, info panel and thumbnails are three stacked blocks in normal flow.
// Nothing is positioned on top of anything else. On phones the thumbnails sit right under the
// photo (CSS `order`), so they stay in view and don't move when the info panel changes height.
import Link from 'next/link';
import { useState } from 'react';
import ProductArt from '@/components/product/ProductArt';
import type { ProductPreview } from '@/lib/catalog';
import { formatPrice } from '@/lib/format';

const TINTS = ['var(--tint-gold)', 'var(--tint-blue)', 'var(--tint-rose)', 'var(--tint-green)'];

export default function HeroStage({ products }: { products: ProductPreview[] }) {
  const [index, setIndex] = useState(0);
  const [colourName, setColourName] = useState<string | null>(null);

  const product = products[index];
  const colour = product.colours.find((c) => c.name === colourName) ?? product.colours[0];

  const select = (next: number) => {
    setIndex(next);
    setColourName(null);
  };

  return (
    <div
      className="flex min-w-0 flex-col rounded-[2rem] p-3 transition-colors duration-300 sm:p-5"
      style={{ backgroundColor: TINTS[index % TINTS.length] }}
    >
      {/* Phones: a square as wide as the panel. Larger screens: a fixed height. */}
      <div className="aspect-square overflow-hidden sm:aspect-auto sm:h-80 sm:py-2">
        {/* A new key = a new element, which replays the .swap-in transition.
            Square frame: product photos are mostly portrait, a wide frame would crop them to a strip. */}
        <div key={`${product.id}-${colour?.name}`} className="swap-in relative mx-auto aspect-square h-full max-w-full overflow-hidden rounded-3xl">
          <ProductArt
            art={product.art}
            image={product.image}
            alt={product.name}
            fill={colour?.hex ?? product.fill}
            className="drop-shadow-lg"
            sizes="(min-width: 1024px) 45vw, 100vw"
            eager
          />
        </div>
      </div>

      {/* Minimum height, so the page doesn't jump much between products. */}
      <div className="mt-3 flex min-h-24 flex-wrap content-center items-center justify-between gap-3 rounded-2xl bg-base-200/85 px-4 py-3 max-sm:order-last sm:px-5">
        <div className="min-w-0 flex-1 basis-32 sm:basis-40">
          <h2 className="font-semibold leading-snug">{product.name}</h2>
          <p className="font-semibold tabular-nums">
            {product.hasRange && 'From '}
            {formatPrice(product.price)}
          </p>
        </div>

        {product.colours.length > 0 && (
          <div className="flex flex-wrap gap-3 max-sm:order-last max-sm:w-full" role="group" aria-label="Colour">
            {product.colours.map((c) => (
              <button
                key={c.name}
                type="button"
                aria-label={c.name}
                aria-pressed={c.name === colour?.name}
                onClick={() => setColourName(c.name)}
                className="press size-9 cursor-pointer sm:size-8 rounded-full border border-base-content/30 aria-pressed:ring-2 aria-pressed:ring-base-content aria-pressed:ring-offset-2 aria-pressed:ring-offset-base-200"
                style={{ backgroundColor: c.hex }}
              />
            ))}
          </div>
        )}

        <Link href={`/products/${product.slug}`} className="press btn btn-accent rounded-full">
          View product
        </Link>
      </div>

      <div className="mt-3 flex justify-center gap-2 sm:mt-4" role="group" aria-label="Featured products">
        {products.map((p, i) => (
          <button
            key={p.id}
            type="button"
            aria-label={p.name}
            aria-pressed={i === index}
            onClick={() => select(i)}
            className="press relative aspect-square min-w-0 max-w-14 flex-1 cursor-pointer overflow-hidden rounded-2xl bg-base-200/60 p-1.5 aria-pressed:bg-base-200 aria-pressed:ring-2 aria-pressed:ring-base-content"
          >
            <ProductArt art={p.art} image={p.image} fill={p.colours[0]?.hex ?? p.fill} sizes="56px" />
          </button>
        ))}
      </div>
    </div>
  );
}
