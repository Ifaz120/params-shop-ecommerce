import Link from 'next/link';
import type { ProductPreview } from '@/lib/catalog';
import { formatPrice } from '@/lib/format';
import ProductArt from './ProductArt';

export default function ProductCard({ product }: { product: ProductPreview }) {
  return (
    <Link href={`/products/${product.slug}`} className="press block min-w-0 snap-start">
      <div className="relative mb-3 aspect-[4/5] overflow-hidden rounded-3xl bg-base-200 p-5">
        <ProductArt art={product.art} image={product.image} alt={product.name} fill={product.colours[0]?.hex ?? product.fill}
          sizes="(min-width: 1024px) 25vw, (min-width: 640px) 33vw, 50vw" />
      </div>
      {product.brand && <p className="text-sm text-base-content/70">{product.brand}</p>}
      <h3 className="font-semibold leading-snug">{product.name}</h3>
      <p className="font-semibold tabular-nums">
        {product.hasRange && 'From '}
        {formatPrice(product.price)}
        {product.was && <s className="ml-2 font-normal text-base-content/60">{formatPrice(product.was)}</s>}
      </p>
      {product.soldOut && <p className="text-sm text-base-content/70">Out of stock</p>}
    </Link>
  );
}
