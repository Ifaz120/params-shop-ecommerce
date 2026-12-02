'use client';
// /cart. It lives in the browser because the cart belongs to the signed-in user, and only the
// browser holds the access token.
import Link from 'next/link';
import { useEffect, useRef, useState, type ReactNode } from 'react';
import Reveal from '@/components/ui/Reveal';
import { useToast } from '@/components/ui/Feedback';
import { useAuth } from '@/components/auth/AuthProvider';
import { ApiError } from '@/lib/api';
import { formatPrice } from '@/lib/format';
import { loginHref } from '@/lib/redirect';
import type { Cart, CartLine } from '@/types/cart';
import CartLineItem from './CartLineItem';
import { useCart } from './CartProvider';

export default function CartPageView() {
  const { status } = useAuth();
  const { cart, failed, reload, addItem, setQuantity, removeItem } = useCart();
  const toast = useToast();
  const [saving, setSaving] = useState(false);

  // Prices and stock may have changed: ask again every time the page is shown.
  // (Next.js keeps left pages alive, and runs effects again when you come back.)
  useEffect(() => {
    void reload();
  }, [reload]);

  // One change at a time, so two quick clicks can't fight each other.
  const change = async (action: () => Promise<Cart>, done?: () => void) => {
    setSaving(true);
    try {
      await action();
      done?.();
    } catch (problem) {
      const reachable = problem instanceof ApiError && problem.status > 0 && problem.status < 500;
      toast.error(reachable ? problem.message : 'Cannot reach the server. Please try again.');
      await reload(); // show what the server really has now
    } finally {
      setSaving(false);
    }
  };

  // Removing is not asked twice: it is undone from the toast instead (faster, and just as safe).
  const remove = (line: CartLine) =>
    change(() => removeItem(line.variantId), () =>
      toast.success(`${line.product.name} removed from your cart.`, {
        action: line.variant && !line.issue
          ? { label: 'Undo', onClick: () => void change(() => addItem(line.product._id, line.variantId, line.quantity)) }
          : undefined,
      }));

  // A failed reload leaves the old numbers on screen: say so once per failure.
  const told = useRef(false);
  useEffect(() => {
    if (failed && cart && !told.current) toast.error('Could not refresh your cart. Prices and stock may be out of date.');
    told.current = failed;
  }, [failed, cart, toast]);

  if (status === 'guest') {
    return (
      <Message title="Your cart" text="Sign in to see your cart.">
        <Link href={loginHref('/cart')} className="press btn btn-primary rounded-full">
          Sign in
        </Link>
      </Message>
    );
  }

  if (!cart) {
    return failed ? (
      <Message title="We couldn’t load your cart" text="Check your connection and try again.">
        <button type="button" onClick={() => void reload()} className="press btn btn-primary rounded-full">
          Try again
        </button>
      </Message>
    ) : (
      <div className="space-y-3" role="status" aria-label="Loading cart">
        <div className="skeleton h-10 w-40 rounded-full" />
        <div className="skeleton h-32 rounded-3xl" />
        <div className="skeleton h-32 rounded-3xl" />
      </div>
    );
  }

  const { items, summary } = cart;

  if (!items.length) {
    return (
      <Message title="Your cart is empty" text="Things you add will show up here.">
        <Link href="/products" className="press btn btn-primary rounded-full">
          Shop all products
        </Link>
      </Message>
    );
  }

  return (
    <>
      <Reveal as="h1" from="left" className="mb-6 font-display text-3xl font-bold tracking-tight sm:text-4xl">Your cart</Reveal>

      {failed && (
        <p className="mb-4 rounded-2xl border border-error px-4 py-3 text-sm font-medium text-error">
          Could not refresh your cart. Prices and stock may be out of date.
        </p>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_20rem] lg:gap-10">
        <Reveal from="left" delay={100}>
        <ul className="space-y-3">
          {items.map((line) => (
            <CartLineItem key={line.variantId} line={line} disabled={saving}
              onQuantity={(quantity) => void change(() => setQuantity(line.variantId, quantity))}
              onRemove={() => void remove(line)} />
          ))}
        </ul>
        </Reveal>

        <Reveal as="section" from="right" delay={160} aria-label="Order summary" className="rounded-3xl bg-base-200 p-5 lg:sticky lg:top-20">
          <div className="flex items-baseline justify-between gap-4">
            <h2 className="font-bold">
              Subtotal <span className="font-normal text-base-content/70">({summary.totalQuantity} {summary.totalQuantity === 1 ? 'item' : 'items'})</span>
            </h2>
            <p className="text-xl font-bold tabular-nums" aria-live="polite">
              {formatPrice(summary.subtotal)}
            </p>
          </div>
          <p className="mt-1 mb-4 text-sm text-base-content/70">Delivery charge is added at checkout.</p>

          {summary.hasIssues ? (
            <>
              <button type="button" disabled className="btn btn-accent btn-lg w-full rounded-full text-base">
                Checkout
              </button>
              <p className="mt-2 text-sm font-medium text-error">Fix the marked items to check out.</p>
            </>
          ) : (
            <Link href="/checkout" className="press btn btn-accent btn-lg w-full rounded-full text-base">
              Checkout
            </Link>
          )}
          <p className="mt-3 text-center text-sm">
            <Link href="/products" className="link link-primary tap inline-flex items-center font-semibold">
              Continue shopping
            </Link>
          </p>
        </Reveal>
      </div>
    </>
  );
}

function Message({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <div className="rounded-3xl bg-base-200 px-6 py-12 text-center">
      <h1 className="font-display text-2xl font-bold">{title}</h1>
      <p className="mt-1 mb-5 text-base-content/70">{text}</p>
      {children}
    </div>
  );
}
