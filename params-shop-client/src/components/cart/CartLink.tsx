'use client';
// The cart icon in the navbar, with the number of things in the cart.
import Link from 'next/link';
import { CartIcon } from '@/components/icons';
import { useCart } from './CartProvider';

export default function CartLink() {
  const { cart } = useCart();
  const count = cart?.items.reduce((total, line) => total + line.quantity, 0) ?? 0;

  return (
    <Link href="/cart" className="press btn btn-ghost btn-circle" aria-label={count ? `Cart, ${count} items` : 'Cart'}>
      <span className="indicator">
        <CartIcon />
        {count > 0 && (
          <span className="indicator-item badge badge-accent badge-xs min-w-4 px-1 font-bold tabular-nums">
            {count > 99 ? '99+' : count}
          </span>
        )}
      </span>
    </Link>
  );
}
