'use client';
// /checkout. Decides what to show: sign in first, nothing to buy, fix the cart, or the form.
import Link from 'next/link';
import { useEffect, useLayoutEffect, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { useCart } from '@/components/cart/CartProvider';
import { loginHref } from '@/lib/redirect';
import Reveal from '@/components/ui/Reveal';
import CheckoutForm from './CheckoutForm';
import StatusMessage from './StatusMessage';

const button = 'press btn btn-primary rounded-full';

export default function CheckoutView() {
  const { status, user } = useAuth();
  const { cart, failed, reload } = useCart();
  // The form stays up while its own order empties the cart.
  const [hadItems, setHadItems] = useState(false);
  if (cart?.items.length && !hadItems) setHadItems(true);

  // Next.js keeps a left page alive: next visit starts from what the cart holds then.
  useLayoutEffect(() => () => setHadItems(false), []);

  useEffect(() => {
    void reload(); // fresh prices and stock before ordering
  }, [reload]);

  if (status === 'guest') {
    return (
      <StatusMessage title="Checkout" text="Sign in to place your order.">
        <Link href={loginHref('/checkout')} className={button}>
          Sign in
        </Link>
      </StatusMessage>
    );
  }
  if (!user || !cart) {
    return failed ? (
      <StatusMessage title="We couldn’t load your cart" text="Check your connection and try again.">
        <button type="button" onClick={() => void reload()} className={button}>
          Try again
        </button>
      </StatusMessage>
    ) : (
      <div className="skeleton h-96 rounded-3xl" role="status" aria-label="Loading checkout" />
    );
  }
  if (!cart.items.length && !hadItems) {
    return (
      <StatusMessage title="Your cart is empty" text="Add something before checking out.">
        <Link href="/products" className={button}>
          Shop all products
        </Link>
      </StatusMessage>
    );
  }
  if (cart.summary.hasIssues) {
    return (
      <StatusMessage title="Your cart needs a change" text="Something is unavailable or low on stock.">
        <Link href="/cart" className={button}>
          Go to cart
        </Link>
      </StatusMessage>
    );
  }

  return (
    <>
      <Reveal as="h1" from="left" className="mb-6 font-display text-3xl font-bold tracking-tight sm:text-4xl">Checkout</Reveal>
      {/* key: another person signing in gets a blank form */}
      <CheckoutForm key={user._id} cart={cart} user={user} />
    </>
  );
}
