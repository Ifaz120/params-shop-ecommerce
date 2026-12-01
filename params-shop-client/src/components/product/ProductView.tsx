'use client';
// The interactive part of a product page: picture, price, option buttons, quantity, add to cart.
// Everything shown depends on ONE piece of state: which variant is chosen.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLayoutEffect, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { useCart } from '@/components/cart/CartProvider';
import { ApiError } from '@/lib/api';
import { COLOUR_HEX, toPreview } from '@/lib/catalog';
import { formatPrice } from '@/lib/format';
import { loginHref } from '@/lib/redirect';
import { changeOption, isInStock, linkedPhoto, MAX_PER_ITEM, startingVariant } from '@/lib/variants';
import type { Product } from '@/types/product';
import ProductArt from './ProductArt';

type Message = { kind: 'added' | 'problem'; text: string } | null;

export default function ProductView({ product, wantedVariant }: { product: Product; wantedVariant?: string }) {
  const { status } = useAuth();
  const { addItem } = useCart();
  const router = useRouter();
  const [variant, setVariant] = useState(() => startingVariant(product.variants, wantedVariant));
  const [quantity, setQuantity] = useState(1);
  const [photo, setPhoto] = useState(() => linkedPhoto(product, variant) ?? 0);
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState<Message>(null);

  // Next.js keeps a page alive (hidden) after you leave it: drop old messages.
  useLayoutEffect(
    () => () => {
      setMessage(null);
      setBusy(false);
    },
    [],
  );

  const max = Math.min(variant.stock, MAX_PER_ITEM);
  const soldOut = variant.stock === 0;

  // Placeholder drawing (until there are photos), coloured like the chosen colour.
  const preview = toPreview(product);
  const colourIndex = product.options.findIndex((o) => /^colou?r$/i.test(o.name));
  const fill = COLOUR_HEX[variant.values[colourIndex]?.toLowerCase()] ?? preview.fill;

  const choose = (option: number, value: string) => {
    const next = changeOption(product.variants, variant, option, value);
    setVariant(next);
    // Show the new choice's picture. With none linked, don't leave another choice's picture up.
    const showingLinked = product.optionImages?.some((link) => link.image === product.images[photo]);
    setPhoto(linkedPhoto(product, next) ?? (showingLinked ? 0 : photo));
    setQuantity(1);
    setMessage(null);
  };

  const signInFirst = () => router.push(loginHref(`/products/${product.slug}?variant=${variant._id}`));

  const addToCart = async () => {
    if (status !== 'authenticated') return signInFirst();
    setBusy(true);
    setMessage(null);
    try {
      // Only ids and a quantity are sent. The server decides the price.
      const data = await addItem(product._id, variant._id, quantity);
      const inCart = data.items.find((i) => i.variantId === variant._id)?.quantity ?? quantity;
      setMessage({ kind: 'added', text: `Added to your cart. You now have ${inCart} of this one.` });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return signInFirst();
      const reachable = error instanceof ApiError && error.status > 0 && error.status < 500;
      setMessage({ kind: 'problem', text: reachable ? error.message : 'Cannot reach the server. Please try again.' });
      if (reachable) router.refresh(); // stock may have changed since the page was loaded
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-8 md:grid-cols-2 lg:gap-12">
      <div className="mx-auto w-full max-w-xl">
        <div className="relative aspect-square overflow-hidden rounded-3xl bg-base-200 p-8">
          <ProductArt art={preview.art} fill={fill} image={product.images[photo] ?? null} alt={product.name}
            sizes="(min-width: 768px) 50vw, 100vw" eager />
        </div>
        {product.images.length > 1 && (
          <div className="mt-3 flex gap-2 overflow-x-auto p-1">
            {product.images.map((image, i) => (
              <button key={image} type="button" onClick={() => setPhoto(i)} aria-pressed={i === photo}
                aria-label={`Photo ${i + 1}`}
                className={`press relative size-16 shrink-0 overflow-hidden rounded-2xl border-2 bg-base-200 p-1 ${i === photo ? 'border-primary' : 'border-transparent'}`}>
                <ProductArt art={preview.art} fill={fill} image={image} sizes="64px" />
              </button>
            ))}
          </div>
        )}
      </div>

      <div className="break-words">
        {product.brand && <p className="text-base-content/70">{product.brand}</p>}
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">{product.name}</h1>
        <p className="mt-3 text-2xl font-semibold tabular-nums">
          {formatPrice(variant.finalPrice)}
          {variant.finalPrice < variant.price && (
            <s className="ml-3 text-lg font-normal text-base-content/60">{formatPrice(variant.price)}</s>
          )}
        </p>
        <p className={`mt-1 text-sm ${soldOut ? 'font-medium text-error' : 'text-base-content/70'}`} role="status">
          {soldOut ? 'Out of stock' : variant.stock <= 5 ? `Only ${variant.stock} left` : 'In stock'}
        </p>

        {product.options.map((option, optionIndex) => (
          <fieldset key={option.name} className="mt-6 min-w-0">
            <legend className="mb-2 text-sm font-semibold">
              {option.name}: <span className="font-normal">{variant.values[optionIndex]}</span>
            </legend>
            <div className="flex flex-wrap gap-2">
              {option.values
                // a value no variant uses is not offered at all
                .filter((value) => product.variants.some((v) => v.values[optionIndex] === value))
                .map((value) => {
                  const selected = variant.values[optionIndex] === value;
                  const available = isInStock(product.variants, variant, optionIndex, value);
                  return (
                    <button key={value} type="button" onClick={() => choose(optionIndex, value)} aria-pressed={selected}
                      aria-label={available ? value : `${value}, out of stock`}
                      className={`press btn max-w-full min-w-12 rounded-full ${
                        selected ? 'btn-primary' : 'border-base-300 bg-base-200'
                      } ${available ? '' : 'border-dashed line-through opacity-60'}`}>
                      {value}
                    </button>
                  );
                })}
            </div>
          </fieldset>
        ))}

        {/* Phones: this stays at the bottom of the screen until you scroll past its own place
            (CSS `sticky`). The result message is inside it, so it can't appear out of view. */}
        <div className="mt-8 max-md:sticky max-md:bottom-0 max-md:z-20 max-md:-mx-4 max-md:border-t max-md:border-base-300 max-md:bg-base-100 max-md:px-4 max-md:pt-3 max-md:pb-[calc(0.75rem+env(safe-area-inset-bottom))]">
          <div className="flex items-center gap-3">
            <div role="group" aria-label="Quantity" className="flex items-center rounded-full border border-base-300 bg-base-200">
              <button type="button" onClick={() => setQuantity(quantity - 1)} disabled={quantity <= 1}
                aria-label="Decrease quantity" className="press btn btn-circle btn-ghost sm:btn-lg">
                −
              </button>
              <output className="w-6 sm:w-8 text-center font-semibold tabular-nums">{quantity}</output>
              <button type="button" onClick={() => setQuantity(quantity + 1)} disabled={quantity >= max}
                aria-label="Increase quantity" className="press btn btn-circle btn-ghost sm:btn-lg">
                +
              </button>
            </div>
            <button type="button" onClick={addToCart} disabled={soldOut || busy || status === 'loading'}
              className="press btn btn-accent btn-lg min-w-0 flex-1 rounded-full text-base whitespace-nowrap max-[22rem]:px-2">
              {busy && <span className="loading loading-spinner loading-sm" />}
              {soldOut ? 'Out of stock' : busy ? 'Adding…' : 'Add to cart'}
            </button>
          </div>
          {message && (
            <p role={message.kind === 'problem' ? 'alert' : 'status'}
              className={`swap-in mt-3 rounded-2xl border px-4 py-3 text-sm font-medium ${
                message.kind === 'problem' ? 'border-error text-error' : 'border-base-300 bg-base-200'
              }`}>
              {message.text}
              {message.kind === 'added' && (
                <Link href="/cart" className="link link-primary tap ml-2 inline-flex items-center font-semibold">
                  View cart
                </Link>
              )}
            </p>
          )}
        </div>
        {status === 'guest' && !soldOut && (
          <p className="mt-2 text-sm text-base-content/70">You will be asked to sign in first.</p>
        )}
        <p className="mt-6 text-sm text-base-content/70">Cash on delivery, inside and outside Dhaka.</p>
        <h2 className="mt-6 mb-2 border-t border-base-300 pt-6 font-display text-lg font-bold">Description</h2>
        <p className="whitespace-pre-line text-base-content/80">{product.description}</p>
      </div>
    </div>
  );
}
