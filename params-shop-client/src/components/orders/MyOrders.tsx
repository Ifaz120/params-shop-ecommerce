'use client';
// /orders: the signed-in customer's orders, newest first, 10 per page (?page=2).
import Link from 'next/link';
import { useSearchParams } from 'next/navigation';
import StatusMessage from '@/components/checkout/StatusMessage';
import { formatPrice } from '@/lib/format';
import Pill from '@/components/admin/Pill';
import { formatDate, isAwaitingPayment } from '@/lib/orders';
import { loginHref } from '@/lib/redirect';
import type { Order } from '@/types/order';
import StatusBadge from './StatusBadge';
import Reveal from '@/components/ui/Reveal';
import { useMyData } from './useMyData';

const button = 'press btn btn-primary rounded-full';

export default function MyOrders() {
  const raw = useSearchParams().get('page') ?? '';
  const page = /^\d{1,6}$/.test(raw) && Number(raw) > 0 ? Number(raw) : 1;
  const { status, value, reload } = useMyData<Order[]>(`/orders/my-orders?page=${page}`);
  const here = page > 1 ? `/orders?page=${page}` : '/orders';

  if (status === 'guest') {
    return (
      <StatusMessage title="My orders" text="Sign in to see your orders.">
        <Link href={loginHref(here)} className={button}>
          Sign in
        </Link>
      </StatusMessage>
    );
  }
  if (value === null) return <Skeleton />;
  if (value === 'failed' || value === 'missing') {
    return (
      <StatusMessage title="We couldn’t load your orders" text="Check your connection and try again.">
        <button type="button" onClick={reload} className={button}>
          Try again
        </button>
      </StatusMessage>
    );
  }

  const { data: orders, meta } = value;
  if (!orders.length) {
    return meta?.total ? (
      <StatusMessage title="Nothing on this page" text="You have fewer orders than that.">
        <Link href="/orders" className={button}>
          Go to the first page
        </Link>
      </StatusMessage>
    ) : (
      <StatusMessage title="No orders yet" text="Orders you place will show up here.">
        <Link href="/products" className={button}>
          Shop all products
        </Link>
      </StatusMessage>
    );
  }

  const totalPages = meta?.totalPages ?? 1;
  return (
    <>
      <Reveal as="h1" from="left" className="mb-6 font-display text-3xl font-bold tracking-tight sm:text-4xl">My orders</Reveal>
      <ul className="space-y-3">
        {orders.map((order, index) => {
          const count = order.items.reduce((n, item) => n + item.quantity, 0);
          return (
            <Reveal as="li" key={order._id} delay={Math.min(index, 6) * 60}>
              <Link href={`/orders/${order._id}`}
                className="press flex flex-wrap items-center gap-x-4 gap-y-2 rounded-3xl bg-base-200 p-4 break-words hover:bg-base-300/40 sm:p-5">
                <div className="min-w-0 flex-1">
                  <p className="font-mono font-bold whitespace-nowrap">{order.orderNumber}</p>
                  <p className="text-sm text-base-content/70">
                    {formatDate(order.createdAt)} · {count} {count === 1 ? 'item' : 'items'}
                  </p>
                  <p className="mt-1 truncate text-sm">{order.items.map((item) => item.name).join(', ')}</p>
                </div>
                <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:flex-col sm:items-end">
                  <StatusBadge status={order.status} />
                  {isAwaitingPayment(order) && <Pill tone="warn">Awaiting payment</Pill>}
                  <p className="font-semibold tabular-nums">{formatPrice(order.totalPrice)}</p>
                </div>
              </Link>
            </Reveal>
          );
        })}
      </ul>
      {totalPages > 1 && (
        <nav aria-label="Pagination" className="mt-8 flex flex-wrap items-center justify-center gap-3">
          {page > 1 && (
            <Link href={page === 2 ? '/orders' : `/orders?page=${page - 1}`} className="press btn rounded-full border-base-300 bg-base-200">
              Newer
            </Link>
          )}
          <span className="text-sm text-base-content/70">
            Page {page} of {totalPages}
          </span>
          {page < totalPages && (
            <Link href={`/orders?page=${page + 1}`} className="press btn rounded-full border-base-300 bg-base-200">
              Older
            </Link>
          )}
        </nav>
      )}
    </>
  );
}

const Skeleton = () => (
  <div className="space-y-3" role="status" aria-label="Loading orders">
    <div className="skeleton h-10 w-48 rounded-full" />
    <div className="skeleton h-28 rounded-3xl" />
    <div className="skeleton h-28 rounded-3xl" />
  </div>
);
