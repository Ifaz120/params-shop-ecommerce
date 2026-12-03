// A product in a grid or row: photo (with badges), brand, name, price.
// Mouse users also get, on hover: a slight photo zoom, the name in amber, and a quick-action pill rising from the bottom of
// the photo ("Add to cart" when there is nothing to choose, else "View options" / "View"). On touch screens none of that
// shows (`mouse:` in globals.css): a hover would stick after a tap. Keyboard users see the pill while the card is focused.
import Link from 'next/link';
import type { ProductPreview } from '@/lib/catalog';
import { formatPrice } from '@/lib/format';
import ProductArt from './ProductArt';
import QuickAdd from './QuickAdd';

const badge = 'rounded-full px-2.5 py-0.5 text-xs font-semibold shadow-sm';
// The pill's arrival: fades in and rises 8px (fade only with reduced motion). The button inside keeps its own `press`.
const pillArrival =
  'translate-y-2 opacity-0 transition-[opacity,translate] duration-250 ease-(--ease-out-strong) motion-reduce:translate-y-0 ' +
  'group-hover:translate-y-0 group-hover:opacity-100 group-has-[:focus-visible]:translate-y-0 group-has-[:focus-visible]:opacity-100';
const pill = 'inline-flex h-8 items-center gap-1.5 rounded-full px-4 text-sm font-semibold shadow-lg';

export default function ProductCard({ product }: { product: ProductPreview }) {
  return (
    <div className="group relative min-w-0 snap-start">
      <Link href={`/products/${product.slug}`} className="press block rounded-3xl">
        <div className="relative mb-3 overflow-hidden rounded-3xl">
          <div className="relative aspect-[4/5] bg-base-200 p-5 transition-[scale] duration-500 ease-out-strong motion-safe:mouse:group-hover:scale-105">
            <div className={`size-full ${product.soldOut ? 'opacity-50' : ''}`}>
              <ProductArt art={product.art} image={product.image} alt={product.name} fill={product.colours[0]?.hex ?? product.fill}
                sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw" />
            </div>
          </div>
          <div className="absolute top-3 left-3 flex flex-wrap gap-1.5">
            {product.soldOut ? (
              <span className={`${badge} bg-base-content text-base-100`}>Out of stock</span>
            ) : (
              <>
                {product.isNew && <span className={`${badge} bg-base-100/90 text-base-content`}>New</span>}
                {product.discount !== null && product.discount > 0 && (
                  <span className={`${badge} bg-accent text-accent-content`}>
                    −{product.discount}%<span className="sr-only"> off</span>
                  </span>
                )}
              </>
            )}
          </div>
        </div>
        {product.brand && <p className="text-sm text-base-content/70">{product.brand}</p>}
        <h3 className="font-semibold leading-snug transition-colors duration-200 ease-(--ease-out-strong) mouse:group-hover:text-accent-ink">
          {product.name}
        </h3>
        <p className="font-semibold tabular-nums">
          {product.hasRange && 'From '}
          {formatPrice(product.price)}
          {product.was && <s className="ml-2 font-normal text-base-content/60">{formatPrice(product.was)}</s>}
        </p>
      </Link>

      {/* Over the bottom of the photo (same width and 4:5 shape). Not inside the link: it may hold a button.
          Clicks on the empty part, and on the "View" pills, fall through to the link underneath. */}
      <div className="pointer-events-none absolute inset-x-0 top-0 hidden aspect-[4/5] items-end justify-center pb-3 mouse:flex">
        <div className={pillArrival}>
          {product.quickAddVariantId ? (
            <QuickAdd productId={product.id} variantId={product.quickAddVariantId} slug={product.slug} name={product.name}
              className={`press btn btn-accent btn-sm pointer-events-auto rounded-full shadow-lg`} />
          ) : (
            <span aria-hidden="true" className={`${pill} bg-base-100/90 text-base-content backdrop-blur-sm`}>
              {product.needsChoice ? 'View options' : 'View'}
            </span>
          )}
        </div>
      </div>
    </div>
  );
}
