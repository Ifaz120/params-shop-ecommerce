// A product's picture: its photo if it has one, otherwise a simple drawing.
// Always fills its parent box and keeps its proportions, so it can never spill over neighbours.
import Image from 'next/image';
import type { ReactNode } from 'react';
import type { ArtKind } from '@/lib/catalog';

const outline = { stroke: '#7c84a3', strokeWidth: 0.8 };

const drawings: Record<ArtKind, (fill: string) => ReactNode> = {
  tshirt: (fill) => (
    <path d="M36 14 14 24 4 44l17 8 5-8v48h48V44l5 8 17-8-10-20-22-10c-2 8-8 12-14 12s-12-4-14-12Z" fill={fill} {...outline} />
  ),
  panjabi: (fill) => (
    <>
      <path d="M38 8 18 18 6 58l12 4 9-24-5 58h56l-5-58 9 24 12-4-12-40-20-10-12 8Z" fill={fill} {...outline} />
      <path d="M50 16v34" stroke="#f5b220" strokeWidth="3" />
      <g fill="#f5b220">
        <circle cx="50" cy="24" r="2.4" />
        <circle cx="50" cy="34" r="2.4" />
        <circle cx="50" cy="44" r="2.4" />
      </g>
    </>
  ),
  sneaker: (fill) => (
    <>
      <path d="M8 64V38c8 2 12 8 20 6l8-10 16 18c10 8 28 6 38 14 4 3 4 8 3 11H8Z" fill={fill} />
      <path d="M6 70h88c0 8-5 11-12 11H14c-6 0-9-4-8-11Z" fill="#fff" {...outline} />
      <path d="m42 42-9 8m17 0-9 8m17 0-8 7" stroke="#fff" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  watch: (fill) => (
    <>
      <path d="M36 4h28l4 28H32ZM32 68h36l-4 28H36Z" fill={fill} {...outline} />
      <circle cx="50" cy="50" r="27" fill="#c9cedb" />
      <circle cx="50" cy="50" r="22" fill="#fff" />
      <path d="M50 36v14l10 7" fill="none" stroke="#16204a" strokeWidth="3" strokeLinecap="round" />
      <rect x="77" y="46" width="6" height="8" rx="2" fill="#c9cedb" />
    </>
  ),
  backpack: (fill) => (
    <>
      <path d="M36 20v-6c0-12 28-12 28 0v6" fill="none" stroke={fill} strokeWidth="6" />
      <rect x="18" y="18" width="64" height="76" rx="22" fill={fill} />
      <rect x="28" y="56" width="44" height="30" rx="9" fill="#fff" opacity=".18" />
      <path d="M34 65h32" stroke="#f5b220" strokeWidth="3" strokeLinecap="round" />
    </>
  ),
  wallet: (fill) => (
    <>
      <rect x="10" y="24" width="80" height="56" rx="10" fill={fill} />
      <rect x="58" y="42" width="34" height="22" rx="7" fill="#c9855a" />
      <circle cx="69" cy="53" r="3.5" fill="#fff" />
    </>
  ),
  bag: (fill) => (
    <>
      <path d="M35 36V24c0-20 30-20 30 0v12" fill="none" stroke={fill} strokeWidth="6" />
      <path d="M20 32h60l6 62H14Z" fill={fill} />
    </>
  ),
};

// Hosts listed in next.config `images.remotePatterns`: Next.js resizes these. Others are shown as they are.
const OPTIMISED_HOSTS = ['images.unsplash.com'];
const canOptimise = (src: string) => {
  try {
    return OPTIMISED_HOSTS.includes(new URL(src).hostname);
  } catch {
    return false;
  }
};

type Props = {
  art: ArtKind;
  fill: string;
  image?: string | null;
  alt?: string;
  className?: string; // applies to the drawing only
  sizes?: string; // how wide the photo is on screen, so the browser downloads a fitting size
  eager?: boolean; // load straight away, first (the big photo at the top of a page)
};

// A photo covers the WHOLE nearest `relative` box, padding included (absolute positioning),
// so a padded frame that suits the drawing still shows a photo edge to edge.
export default function ProductArt({ art, fill, image, alt = '', className = '', sizes = '50vw', eager }: Props) {
  if (image) {
    return (
      <Image
        src={image}
        alt={alt}
        fill
        sizes={sizes}
        loading={eager ? 'eager' : undefined}
        fetchPriority={eager ? 'high' : undefined}
        unoptimized={!canOptimise(image)}
        className="object-cover"
      />
    );
  }
  return (
    <svg viewBox="0 0 100 100" aria-hidden="true" className={`size-full min-h-0 ${className}`}>
      {drawings[art](fill)}
    </svg>
  );
}
