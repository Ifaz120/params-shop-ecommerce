'use client';
// The card's "Add to cart" pill, for a product with no options (one variant, nothing to choose). Same flow as the
// product page: signed out -> sign in first; the server decides the price; the result is a toast.
// It is a sibling of the card's link, never inside it (a button inside a link is invalid and clicks would navigate).
import { useRouter } from 'next/navigation';
import { useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { useCart } from '@/components/cart/CartProvider';
import { useToast } from '@/components/ui/Feedback';
import { ApiError } from '@/lib/api';
import { loginHref } from '@/lib/redirect';

type Props = { productId: string; variantId: string; slug: string; name: string; className: string };

export default function QuickAdd({ productId, variantId, slug, name, className }: Props) {
  const { status } = useAuth();
  const { addItem } = useCart();
  const router = useRouter();
  const toast = useToast();
  const [busy, setBusy] = useState(false);

  const signInFirst = () => {
    toast.info('Please sign in to add items to your cart.');
    router.push(loginHref(`/products/${slug}`));
  };

  const add = async () => {
    if (status !== 'authenticated') return signInFirst();
    setBusy(true);
    try {
      const data = await addItem(productId, variantId, 1);
      const inCart = data.items.find((i) => i.variantId === variantId)?.quantity ?? 1;
      toast.success(`Added to your cart. You now have ${inCart} of this one.`, { action: { label: 'View cart', href: '/cart' } });
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) return signInFirst();
      const reachable = error instanceof ApiError && error.status > 0 && error.status < 500;
      toast.error(reachable ? error.message : 'Cannot reach the server. Please try again.');
      if (reachable) router.refresh(); // stock may have changed since the page was loaded
    } finally {
      setBusy(false);
    }
  };

  return (
    <button type="button" onClick={add} disabled={busy || status === 'loading'} aria-label={`Add ${name} to cart`} className={className}>
      {busy && <span className="loading loading-spinner loading-xs" />}
      {busy ? 'Adding…' : 'Add to cart'}
    </button>
  );
}
