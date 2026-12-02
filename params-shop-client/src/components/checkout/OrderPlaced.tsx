'use client';
// /checkout/success?order=<id>. Reads the order back from the server, so it survives a refresh.
import Link from 'next/link';
import { useCallback, useEffect, useState } from 'react';
import { useAuth } from '@/components/auth/AuthProvider';
import { ApiError } from '@/lib/api';
import { formatPrice } from '@/lib/format';
import { loginHref } from '@/lib/redirect';
import { authFetch } from '@/lib/session';
import type { Order } from '@/types/order';
import Reveal from '@/components/ui/Reveal';
import StatusMessage from './StatusMessage';

const button = 'press btn btn-primary rounded-full';

export default function OrderPlaced({ orderId }: { orderId: string }) {
  const { status, user } = useAuth();
  const [result, setResult] = useState<{ owner: string; order: Order | 'missing' | 'failed' } | null>(null);
  const userId = user?._id;

  const load = useCallback(() => {
    if (!userId || !orderId) return;
    authFetch<Order>(`/orders/${encodeURIComponent(orderId)}`).then(
      ({ data }) => setResult({ owner: userId, order: data }),
      (error) => {
        const notFound = error instanceof ApiError && (error.status === 404 || error.status === 400);
        setResult({ owner: userId, order: notFound ? 'missing' : 'failed' });
      },
    );
  }, [userId, orderId]);

  useEffect(load, [load]);

  if (status === 'guest') {
    return (
      <StatusMessage title="Your order" text="Sign in to see it.">
        <Link href={loginHref(`/checkout/success?order=${encodeURIComponent(orderId)}`)} className={button}>
          Sign in
        </Link>
      </StatusMessage>
    );
  }

  const order = !orderId ? 'missing' : result && result.owner === userId ? result.order : null;

  if (order === null) return <div className="skeleton h-96 rounded-3xl" role="status" aria-label="Loading your order" />;
  if (order === 'missing') {
    return (
      <StatusMessage title="Order not found" text="We could not find that order on your account.">
        <Link href="/products" className={button}>
          Shop all products
        </Link>
      </StatusMessage>
    );
  }
  if (order === 'failed') {
    return (
      <StatusMessage title="We couldn’t load your order" text="Check your connection and try again.">
        <button type="button" onClick={load} className={button}>
          Try again
        </button>
      </StatusMessage>
    );
  }

  const a = order.deliveryAddress;
  return (
    <Reveal from="zoom" className="mx-auto max-w-xl rounded-3xl bg-base-200 p-6 break-words sm:p-8">
      <h1 className="font-display text-3xl font-bold tracking-tight">Thank you for your order</h1>
      <p className="mt-2">
        Order number <b className="font-mono">{order.orderNumber}</b>
      </p>
      <p className="text-sm text-base-content/70">
        We will check it and may call you on {a.phone} to confirm. Pay in cash when it arrives.
      </p>

      <ul className="mt-6 space-y-2 border-t border-base-300 pt-4 text-sm">
        {order.items.map((item) => (
          <li key={item.variant} className="flex justify-between gap-3">
            <span className="min-w-0">
              {item.name}
              {item.variantTitle !== 'Default' && ` (${item.variantTitle})`} × {item.quantity}
            </span>
            <span className="tabular-nums">{formatPrice(item.price * item.quantity)}</span>
          </li>
        ))}
      </ul>
      <dl className="mt-3 space-y-1 border-t border-base-300 pt-3 tabular-nums">
        <div className="flex justify-between">
          <dt>Delivery</dt>
          <dd>{order.shippingPrice ? formatPrice(order.shippingPrice) : 'Free'}</dd>
        </div>
        <div className="flex justify-between text-xl font-bold">
          <dt>Total to pay</dt>
          <dd>{formatPrice(order.totalPrice)}</dd>
        </div>
      </dl>

      <h2 className="mt-6 mb-1 font-bold">Delivering to</h2>
      <p className="text-sm">
        {a.fullName}, {a.phone}
        <br />
        {a.addressLine}, {a.area}, {a.district}
        {a.note && (
          <>
            <br />
            Note: {a.note}
          </>
        )}
      </p>
      <Link href={`/orders/${order._id}`} className="press btn btn-accent btn-lg mt-6 w-full rounded-full text-base">
        Track this order
      </Link>
      <p className="mt-3 text-center text-sm">
        <Link href="/products" className="link link-primary tap inline-flex items-center font-semibold">
          Continue shopping
        </Link>
      </p>
    </Reveal>
  );
}
