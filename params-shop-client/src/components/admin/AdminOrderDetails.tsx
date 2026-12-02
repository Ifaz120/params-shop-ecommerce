'use client';
// /admin/orders/<id>: everything needed to handle one order — who to call, what to pack, where to send it.
import Link from 'next/link';
import { useLayoutEffect, useState } from 'react';
import StatusMessage from '@/components/checkout/StatusMessage';
import { useMyData } from '@/components/orders/useMyData';
import Image from 'next/image';
import { ADMIN_STATUS_LABEL } from '@/lib/adminOrders';
import { formatPrice } from '@/lib/format';
import { formatDate, paymentLabel } from '@/lib/orders';
import { authFetch } from '@/lib/session';
import type { AdminOrder } from '@/types/order';
import { ShipmentForm, StatusActions } from './AdminOrderActions';
import AdminHeader from './AdminHeader';
import AdminPayment from './AdminPayment';
import AdminStatusBadge, { STATUS_DOT } from './AdminStatusBadge';
import { secondary } from './formStyles';
import { PhoneIcon } from './icons';
import OrderProgress from './OrderProgress';

const card = 'surface p-4 break-words sm:p-6';
const heading = 'mb-3 font-display text-lg font-bold tracking-tight';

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
      <AdminHeader back={{ href: '/admin/orders', label: 'Orders' }} title={order.orderNumber}
        badge={<AdminStatusBadge status={order.status} />} subtitle={`Placed ${formatDate(order.createdAt)}`}>
        <Link href={`/admin/orders/${order._id}/print`} className={secondary}>Print</Link>
      </AdminHeader>
      <OrderProgress status={order.status} />
      {message && (
        <p role={message.isError ? 'alert' : 'status'}
          className={`mb-4 rounded-2xl border px-4 py-3 text-sm font-medium ${message.isError ? 'border-error text-error' : 'border-success'}`}>
          {message.text}
        </p>
      )}

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-[minmax(0,1fr)_21rem] xl:gap-6">
        <div className="space-y-4">
          <section className={card}>
            <h2 className={heading}>Deliver to</h2>
            <p className="font-semibold">{a.fullName}</p>
            <p className="text-sm text-base-content/80">
              {a.addressLine}, {a.area}, {a.district}
              <br />
              {order.shippingZone === 'inside_dhaka' ? 'Inside Dhaka' : 'Outside Dhaka'}
            </p>
            {a.note && <p className="mt-3 rounded-2xl bg-base-300/40 px-3 py-2 text-sm">Customer’s note: {a.note}</p>}
            <a href={`tel:${a.phone}`} className="press btn btn-accent btn-lg mt-3 w-full rounded-full text-base sm:w-auto">
              <PhoneIcon />
              Call {a.phone}
            </a>
            {order.user && (
              <p className="mt-3 border-t border-base-300/70 pt-3 text-sm text-base-content/60">
                Account: {order.user.name} · <span className="break-all">{order.user.email}</span>
              </p>
            )}
          </section>
        </div>

        {/* On a phone the actions come right after "who to call"; on a wide screen they sit alongside. */}
        <div className="space-y-4 xl:col-start-2 xl:row-span-2 xl:row-start-1">
          {/* key: a new status (or another order) starts with empty forms. */}
          <StatusActions key={`${order._id}:${order.status}`} order={order} onDone={onDone} />
          {order.paymentMethod === 'online' && (
            <AdminPayment key={`${order._id}:${order.status}:${order.paymentStatus}`} order={order} onDone={onDone} />
          )}
          <ShipmentForm key={`${order._id}:${order.status}:${order.shipment.courier}:${order.shipment.trackingNumber}`}
            order={order} onDone={onDone} />
        </div>

        <div className="space-y-4">
          <section className={card}>
            <h2 className={heading}>Items</h2>
            <ul className="mb-4 space-y-3 border-b border-base-300/70 pb-4">
              {order.items.map((item) => (
                <li key={item.variant} className="flex items-center gap-3">
                  <span className="relative size-14 shrink-0 overflow-hidden rounded-2xl bg-base-300/60">
                    {item.image && <Image src={item.image} alt="" fill sizes="56px" unoptimized className="object-cover" />}
                  </span>
                  <span className="min-w-0 flex-1 text-sm">
                    <span className="block font-semibold">{item.name}</span>
                    <span className="block text-base-content/70">
                      {item.variantTitle !== 'Default' && `${item.variantTitle} · `}
                      {item.quantity} × {formatPrice(item.price)}
                    </span>
                    {item.sku && <span className="block font-mono text-xs text-base-content/50">{item.sku}</span>}
                  </span>
                  <span className="font-semibold tabular-nums">{formatPrice(item.price * item.quantity)}</span>
                </li>
              ))}
            </ul>
            <dl className="space-y-1 tabular-nums">
              <div className="flex justify-between gap-3 text-sm text-base-content/70">
                <dt>Subtotal</dt>
                <dd>{formatPrice(order.itemsPrice)}</dd>
              </div>
              <div className="flex justify-between gap-3 text-sm text-base-content/70">
                <dt>Delivery</dt>
                <dd>{order.shippingPrice ? formatPrice(order.shippingPrice) : 'Free'}</dd>
              </div>
              <div className="flex justify-between gap-3 pt-1 font-display text-2xl font-bold">
                <dt>Total</dt>
                <dd>{formatPrice(order.totalPrice)}</dd>
              </div>
            </dl>
            <p className="mt-2 text-sm text-base-content/60">
              {paymentLabel(order)}
            </p>
          </section>

          <section className={card}>
            <h2 className={heading}>History</h2>
            <ol className="text-sm">
              {[...order.statusHistory].reverse().map((entry, i, all) => (
                <li key={`${entry.at}-${i}`} className="relative pb-4 pl-6 last:pb-0">
                  {/* the dot, and the line down to the step before it */}
                  <span aria-hidden="true" className="absolute top-1.5 left-0 size-2.5 rounded-full"
                    style={{ backgroundColor: STATUS_DOT[entry.status] }} />
                  {i < all.length - 1 && <span aria-hidden="true" className="absolute top-5 bottom-0 left-1 w-0.5 bg-base-300" />}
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
      </div>
    </>
  );
}
