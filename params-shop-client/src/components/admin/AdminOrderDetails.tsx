'use client';
// /admin/orders/<id>: everything needed to handle one order — who to call, what to pack, where to send it.
import Link from 'next/link';
import { useLayoutEffect, useState } from 'react';
import StatusMessage from '@/components/checkout/StatusMessage';
import { useMyData } from '@/components/orders/useMyData';
import { ADMIN_STATUS_LABEL } from '@/lib/adminOrders';
import { formatPrice } from '@/lib/format';
import { formatDate } from '@/lib/orders';
import { authFetch } from '@/lib/session';
import type { AdminOrder } from '@/types/order';
import { ShipmentForm, StatusActions } from './AdminOrderActions';
import AdminStatusBadge from './AdminStatusBadge';

const card = 'rounded-3xl bg-base-200 p-5 break-words sm:p-6';

export default function AdminOrderDetails({ orderId }: { orderId: string }) {
  const path = /^[0-9a-f]{24}$/i.test(orderId) ? `/orders/${orderId}` : null;
  const { value, reload, replace } = useMyData<AdminOrder>(path);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);
  useLayoutEffect(() => () => setMessage(null), []);

  if (value === null) return <div className="skeleton h-96 rounded-3xl" role="status" aria-label="Loading order" />;
  if (value === 'missing' || value === 'failed') {
    const missing = value === 'missing';
    return (
      <StatusMessage title={missing ? 'Order not found' : 'We couldn’t load the order'}
        text={missing ? 'No order has this address.' : 'Check your connection and try again.'}>
        {missing ? (
          <Link href="/admin/orders" className="press btn btn-primary rounded-full">All orders</Link>
        ) : (
          <button type="button" onClick={reload} className="press btn btn-primary rounded-full">Try again</button>
        )}
      </StatusMessage>
    );
  }

  const order = value.data;
  const a = order.deliveryAddress;

  // Wait for the fresh copy before the buttons come back, so an old status can't be clicked twice.
  const onDone = async (result: { text: string; isError: boolean }) => {
    setMessage(result);
    try {
      replace((await authFetch<AdminOrder>(`/orders/${order._id}`)).data);
    } catch {
      reload();
    }
  };

  return (
    <>
      <p className="mb-2 text-sm">
        <Link href="/admin/orders" className="link link-primary font-semibold">← All orders</Link>
      </p>
      <div className="mb-1 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-3xl font-bold tracking-tight break-all sm:text-4xl">{order.orderNumber}</h1>
        <AdminStatusBadge status={order.status} />
      </div>
      <p className="mb-6 text-sm text-base-content/70">Placed {formatDate(order.createdAt)}</p>
      {message && (
        <p role={message.isError ? 'alert' : 'status'}
          className={`mb-6 rounded-2xl border px-4 py-3 text-sm font-medium ${message.isError ? 'border-error text-error' : 'border-success'}`}>
          {message.text}
        </p>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-10">
        <div className="space-y-6">
          <section className={card}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="mb-2 font-display text-xl font-bold">Deliver to</h2>
                <p className="text-sm">
                  <b>{a.fullName}</b>, {a.phone}
                  <br />
                  {a.addressLine}, {a.area}, {a.district}
                  <br />
                  {order.shippingZone === 'inside_dhaka' ? 'Inside Dhaka' : 'Outside Dhaka'}
                </p>
                {a.note && <p className="mt-2 text-sm">Customer’s note: {a.note}</p>}
              </div>
              <a href={`tel:${a.phone}`} className="press btn btn-sm btn-accent rounded-full">Call</a>
            </div>
            {order.user && (
              <p className="mt-3 border-t border-base-300 pt-3 text-sm text-base-content/70">
                Account: {order.user.name} · <span className="break-all">{order.user.email}</span>
              </p>
            )}
          </section>

          <section className={card}>
            <h2 className="mb-3 font-display text-xl font-bold">Items</h2>
            <ul className="mb-4 space-y-3 border-b border-base-300 pb-4 text-sm">
              {order.items.map((item) => (
                <li key={item.variant} className="flex justify-between gap-3">
                  <span className="min-w-0">
                    <b>{item.quantity} ×</b> {item.name}
                    {item.variantTitle !== 'Default' && ` (${item.variantTitle})`}
                    {item.sku && <span className="block font-mono text-base-content/60">{item.sku}</span>}
                  </span>
                  <span className="tabular-nums">{formatPrice(item.price * item.quantity)}</span>
                </li>
              ))}
            </ul>
            <dl className="space-y-1 tabular-nums">
              <div className="flex justify-between gap-3">
                <dt>Subtotal</dt>
                <dd>{formatPrice(order.itemsPrice)}</dd>
              </div>
              <div className="flex justify-between gap-3">
                <dt>Delivery</dt>
                <dd>{order.shippingPrice ? formatPrice(order.shippingPrice) : 'Free'}</dd>
              </div>
              <div className="flex justify-between gap-3 border-t border-base-300 pt-2 text-xl font-bold">
                <dt>Total</dt>
                <dd>{formatPrice(order.totalPrice)}</dd>
              </div>
            </dl>
            <p className="mt-3 text-sm text-base-content/70">
              {order.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Online payment'} ·{' '}
              {order.paymentStatus === 'paid' ? 'Paid' : 'Not paid yet'}
            </p>
          </section>

          <section className={card}>
            <h2 className="mb-3 font-display text-xl font-bold">History</h2>
            <ol className="space-y-3 text-sm">
              {[...order.statusHistory].reverse().map((entry, i) => (
                <li key={`${entry.at}-${i}`} className="border-l-2 border-base-300 pl-3">
                  <p className="font-semibold">{ADMIN_STATUS_LABEL[entry.status]}</p>
                  <p className="text-base-content/70">
                    {formatDate(entry.at)}
                    {typeof entry.changedBy === 'object' && entry.changedBy && ` · by ${entry.changedBy.name}`}
                  </p>
                  {entry.note && <p>{entry.note}</p>}
                </li>
              ))}
            </ol>
          </section>
        </div>

        {/* On a phone the actions come after the details; on a wide screen they sit alongside. */}
        <div className="space-y-6">
          {/* key: a new status (or another order) starts with empty forms. */}
          <StatusActions key={`${order._id}:${order.status}`} order={order} onDone={onDone} />
          <ShipmentForm key={`${order._id}:${order.status}:${order.shipment.courier}:${order.shipment.trackingNumber}`}
            order={order} onDone={onDone} />
        </div>
      </div>
    </>
  );
}
