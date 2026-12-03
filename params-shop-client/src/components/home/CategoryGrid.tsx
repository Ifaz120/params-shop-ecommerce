// Category tiles. The category with the most sub-categories gets the big tile.
import Image from 'next/image';
import Link from 'next/link';
import Reveal from '@/components/ui/Reveal';
import ProductArt from '@/components/product/ProductArt';
import type { ArtKind } from '@/lib/catalog';
import type { CategoryTreeNode } from '@/types/category';

const STYLES = [
  { tint: 'var(--tint-blue)', fill: '#2b3a8c' },
  { tint: 'var(--tint-rose)', fill: '#a5415c' },
  { tint: 'var(--tint-green)', fill: '#1f6f54' },
  { tint: 'var(--tint-gold)', fill: '#8a5a3b' },
];

const ART: Record<string, ArtKind> = { clothing: 'panjabi', shoes: 'sneaker', watches: 'watch', accessories: 'wallet' };

const href = (slug: string) => `/products?category=${slug}`;

export default function CategoryGrid({ categories }: { categories: CategoryTreeNode[] }) {
  const ordered = [...categories].sort((a, b) => b.children.length - a.children.length);

  return (
    <ul className="grid auto-rows-[11rem] grid-flow-dense grid-cols-2 gap-4 lg:auto-rows-[13rem] lg:grid-cols-4">
      {ordered.map((category, i) => {
        const style = STYLES[i % STYLES.length];
        const big = i === 0;
        const wide = i === 1 && ordered.length === 4;
        const photo = category.image;
        return (
          <Reveal
            as="li"
            key={category._id}
            from={i % 2 === 0 ? 'left' : 'right'}
            distance="70vw"
            delay={i * 110}
            className={`group relative flex flex-col overflow-hidden rounded-3xl p-4 sm:p-5 ${
              big ? 'col-span-2 lg:row-span-2' : wide ? 'col-span-2' : ''
            }`}
            style={{ backgroundColor: style.tint }}
          >
            {photo && (
              // Photo tile: the photo fills the tile, a dark fade at the top keeps the heading readable.
              <>
                <Image
                  src={photo}
                  alt=""
                  fill
                  sizes={big ? '(min-width: 1024px) 50vw, 100vw' : '(min-width: 1024px) 25vw, 50vw'}
                  className="object-cover transition-[scale] duration-300 ease-out-strong motion-safe:mouse:group-hover:scale-105"
                />
                <div className="absolute inset-0 bg-linear-to-b from-black/65 via-black/15 to-transparent" />
              </>
            )}
            {/* Covers the whole tile; the sub-category links sit above it (z-10). */}
            <Link href={href(category.slug)} className="press absolute inset-0 rounded-3xl active:bg-black/15 focus-visible:outline-offset-[-4px]" aria-label={category.name} />
            {/* relative = painted above the photo; pointer-events-none = clicks still reach the tile link. */}
            <h3
              className={`pointer-events-none relative font-display font-bold tracking-tight ${
                big ? 'text-2xl lg:text-3xl' : 'text-lg lg:text-xl'
              } ${photo ? 'text-white' : ''}`}
            >
              {category.name}
            </h3>
            {big && category.children.length > 0 && (
              // Without a photo: limited to the left side on small screens, where the drawing is on the right.
              <ul className={`relative z-10 mt-3 flex flex-wrap gap-2 ${photo ? '' : 'max-w-[60%] sm:max-w-none'}`}>
                {category.children.map((child) => (
                  <li key={child._id}>
                    <Link href={href(child.slug)} className="press btn btn-sm rounded-full border-0 bg-base-200 max-sm:h-10 max-sm:px-4">
                      {child.name}
                    </Link>
                  </li>
                ))}
              </ul>
            )}
            {/* No photo: a drawing that takes only the space left under the text, so it can't cover it. */}
            {!photo && (
              <div
                className={`pointer-events-none ml-auto min-h-0 flex-1 transition-[scale] duration-300 ease-out-strong motion-safe:mouse:group-hover:scale-105 ${
                  big ? 'w-2/5 max-lg:absolute max-lg:right-3 max-lg:bottom-3 max-lg:h-4/5 lg:w-3/5' : 'w-3/5'
                }`}
              >
                <ProductArt art={ART[category.slug] ?? 'bag'} fill={style.fill} />
              </div>
            )}
          </Reveal>
        );
      })}
    </ul>
  );
}
