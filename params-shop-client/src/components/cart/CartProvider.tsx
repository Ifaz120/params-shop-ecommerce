'use client';
// One copy of the cart for the whole app, so the navbar count, the product page and the cart
// page always agree. The server is the source of truth: every change returns the whole new cart.
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { authFetch } from '@/lib/session';
import type { Cart } from '@/types/cart';

type CartContextValue = {
  cart: Cart | null; // null = not loaded (or not signed in)
  failed: boolean; // the last load did not work
  reload: () => Promise<void>;
  addItem: (productId: string, variantId: string, quantity: number) => Promise<Cart>;
  setQuantity: (variantId: string, quantity: number) => Promise<Cart>;
  removeItem: (variantId: string) => Promise<Cart>;
};

const CartContext = createContext<CartContextValue | null>(null);

export default function CartProvider({ children }: { children: ReactNode }) {
  const userId = useAuth().user?._id ?? null;
  // `owner` says whose cart this is, so one person's cart is never shown to the next.
  const [state, setState] = useState<{ owner: string | null; cart: Cart | null; failed: boolean }>({
    owner: null,
    cart: null,
    failed: false,
  });
  // Answers can arrive out of order: only the answer to the newest request is kept.
  const latest = useRef(0);

  const send = useCallback(
    async (path: string, options?: { method: string; body?: unknown }) => {
      const ticket = ++latest.current;
      const { data } = await authFetch<Cart>(path, options);
      if (ticket === latest.current) setState({ owner: userId, cart: data, failed: false });
      return data;
    },
    [userId],
  );

  const reload = useCallback((): Promise<void> => {
    if (!userId) return Promise.resolve();
    return send('/cart').then(
      () => undefined,
      () => setState((now) => ({ owner: userId, cart: now.owner === userId ? now.cart : null, failed: true })),
    );
  }, [userId, send]);

  // Load once someone is signed in (for the navbar count).
  useEffect(() => {
    void reload();
  }, [reload]);

  const mine = userId !== null && state.owner === userId;
  const value = useMemo<CartContextValue>(
    () => ({
      cart: mine ? state.cart : null,
      failed: mine && state.failed,
      reload,
      addItem: (productId, variantId, quantity) =>
        send('/cart/items', { method: 'POST', body: { productId, variantId, quantity } }),
      setQuantity: (variantId, quantity) => send(`/cart/items/${variantId}`, { method: 'PATCH', body: { quantity } }),
      removeItem: (variantId) => send(`/cart/items/${variantId}`, { method: 'DELETE' }),
    }),
    [mine, state, reload, send],
  );

  return <CartContext value={value}>{children}</CartContext>;
}

export function useCart() {
  const cart = useContext(CartContext);
  if (!cart) throw new Error('useCart must be used inside <CartProvider>');
  return cart;
}
