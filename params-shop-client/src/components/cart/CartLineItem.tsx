// One line of the cart. It only displays; the page does the changing.
import Link from 'next/link';
import ProductArt from '@/components/product/ProductArt';
import { artFor, ART_FILL, COLOUR_HEX } from '@/lib/catalog';
import { formatPrice } from '@/lib/format';
import { MAX_PER_ITEM } from '@/lib/variants';
import type { CartLine } from '@/types/cart';

type Props = {
  line: CartLine;
  disabled: boolean; // while any change is being saved
  onQuantity: (quantity: number) => void;
  onRemove: () => void;
};

const problem = ({ issue, variant }: CartLine) => {
  if (issue === 'unavailable') return 'No longer available. Remove it to check out.';
  if (issue === 'out_of_stock') return 'Out of stock. Remove it to check out.';
  if (issue === 'insufficient_stock') return `Only ${variant?.stock} left.`;
  return null;
};

export default function CartLineItem({ line, disabled, onQuantity, onRemove }: Props) {
  const { product, variant, quantity, issue } = line;
  const art = artFor(product.name);
  const colour = variant?.values.map((v) => COLOUR_HEX[v.toLowerCase()]).find(Boolean);
  const max = Math.min(variant?.stock ?? 0, MAX_PER_ITEM);
  // Quantity buttons make sense only for something that can still be bought.
  const adjustable = variant && (!issue || issue === 'insufficient_stock');
  const message = problem(line);

  // Phones: the controls take the full width under the photo. Wider: beside it.
  return (
    <li className="grid grid-cols-[auto_minmax(0,1fr)] content-start gap-x-3 rounded-3xl bg-base-200 p-3 sm:grid-rows-[auto_1fr] sm:gap-x-4 sm:p-4">
      <Link href={`/products/${product.slug}`} aria-hidden="true" tabIndex={-1}
        className="relative size-20 overflow-hidden rounded-2xl bg-base-100 p-2 sm:row-span-2 sm:size-24">
        <ProductArt art={art} fill={colour ?? ART_FILL[art]} image={product.image} sizes="96px" />
      </Link>

      <div className="min-w-0 break-words">
        <Link href={`/products/${product.slug}`} className="font-semibold leading-snug hover:underline">
          {product.name}
        </Link>
        {variant && variant.values.length > 0 && <p className="text-sm text-base-content/70">{variant.title}</p>}
        {variant && <p className="text-sm tabular-nums text-base-content/70">{formatPrice(variant.finalPrice)} each</p>}

        {message && (
          <p className="mt-1 text-sm font-medium text-error">
            {message}
            {issue === 'insufficient_stock' && (
              <button type="button" onClick={() => onQuantity(max)} disabled={disabled} className="link tap ml-2 inline-flex items-center">
                Change to {max}
              </button>
            )}
          </p>
        )}
      </div>

      <div className="col-span-2 mt-3 flex flex-wrap items-center justify-between gap-2 sm:col-span-1 sm:col-start-2 sm:mt-2">
        <div className="flex items-center gap-1">
          {adjustable && (
            <div role="group" aria-label={`Quantity of ${product.name}`}
              className="flex items-center rounded-full border border-base-300">
              <button type="button" onClick={() => onQuantity(Math.min(quantity - 1, max))}
                disabled={disabled || quantity <= 1} aria-label="Decrease quantity"
                className="press btn btn-circle btn-ghost btn-sm tap">
                −
              </button>
              <output className="w-7 text-center text-sm font-semibold tabular-nums">{quantity}</output>
              <button type="button" onClick={() => onQuantity(quantity + 1)} disabled={disabled || quantity >= max}
                aria-label="Increase quantity" className="press btn btn-circle btn-ghost btn-sm tap">
                +
              </button>
            </div>
          )}
          <button type="button" onClick={onRemove} disabled={disabled} aria-label={`Remove ${product.name}`}
            className="press btn btn-ghost btn-sm tap rounded-full">
            Remove
          </button>
        </div>
        {/* a line with a problem is not part of the total, so no line total is shown */}
        {!issue && <p className="ml-auto font-semibold tabular-nums">{formatPrice(line.lineTotal)}</p>}
      </div>
    </li>
  );
}
