'use client';
// /orders/<id>: one order with its progress, history, courier, items, address, and "Cancel" while pending.
import Link from 'next/link';
import { useLayoutEffect, useState } from 'react';
import { useToast } from '@/components/ui/Feedback';
import Reveal from '@/components/ui/Reveal';
import StatusMessage from '@/components/checkout/StatusMessage';
import { ApiError } from '@/lib/api';
import { formatPrice } from '@/lib/format';
import { canCancel, formatDate, ORDER_STEPS, paymentLabel, STATUS_LABEL } from '@/lib/orders';
import type { PaymentResult } from '@/lib/payments';
import { loginHref } from '@/lib/redirect';
import { authFetch } from '@/lib/session';
import type { Order } from '@/types/order';
import PayOnline from './PayOnline';
import StatusBadge from './StatusBadge';
import { useMyData } from './useMyData';

const button = 'press btn btn-primary rounded-full';
const card = 'rounded-3xl bg-base-200 p-5 break-words sm:p-6';

export default function OrderDetails({ orderId, payment = null }: { orderId: string; payment?: PaymentResult | null }) {
  const { status, value, reload, replace } = useMyData<Order>(
    /^[0-9a-f]{24}$/i.test(orderId) ? `/orders/${orderId}` : null,
  );
  // Shown above the order, so it stays visible even when the Cancel box disappears.
  const [notice, setNotice] = useState('');
  useLayoutEffect(() => () => setNotice(''), []);

  if (status === 'guest') {
    return (
      <StatusMessage title="Your order" text="Sign in to see it.">
        <Link href={loginHref(`/orders/${encodeURIComponent(orderId)}`)} className={button}>
          Sign in
        </Link>
      </StatusMessage>
    );
  }
  if (value === null) return <div className="skeleton h-96 rounded-3xl" role="status" aria-label="Loading order" />;
  if (value === 'missing') {
    return (
      <StatusMessage title="Order not found" text="We could not find that order on your account.">
        <Link href="/orders" className={button}>
          My orders
        </Link>
      </StatusMessage>
    );
  }
  if (value === 'failed') {
    return (
      <StatusMessage title="We couldn’t load your order" text="Check your connection and try again.">
        <button type="button" onClick={reload} className={button}>
          Try again
        </button>
      </StatusMessage>
    );
  }

  const order = value.data;
  const a = order.deliveryAddress;
  const { courier, trackingNumber } = order.shipment;

  return (
    <>
      <p className="mb-2 text-sm">
        <Link href="/orders" className="link link-primary tap inline-flex items-center font-semibold">
          ← My orders
        </Link>
      </p>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-3xl font-bold tracking-tight break-all sm:text-4xl">{order.orderNumber}</h1>
        <StatusBadge status={order.status} />
      </div>
      <p className="-mt-4 mb-6 text-sm text-base-content/70">Placed {formatDate(order.createdAt)}</p>
      {notice && (
        <p className="mb-6 rounded-2xl border border-error px-4 py-3 text-sm font-medium text-error">
          {notice}
        </p>
      )}

      <PayOnline order={order} result={payment} reload={reload} />

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-10">
        <Reveal from="left" className="space-y-6">
          <section className={card}>
            <h2 className="mb-4 font-display text-xl font-bold">Progress</h2>
            <Progress order={order} />
            {(courier || trackingNumber) && (
              <p className="mt-4 rounded-2xl bg-base-100 px-4 py-3 text-sm">
                {courier && (
                  <>
                    Courier: <b>{courier}</b>
                  </>
                )}
                {courier && trackingNumber && <br />}
                {trackingNumber && (
                  <>
                    Tracking number: <b className="font-mono break-all">{trackingNumber}</b>
                  </>
                )}
              </p>
            )}
            <h3 className="mt-6 mb-2 text-sm font-bold">History</h3>
            <ol className="space-y-2 text-sm">
              {[...order.statusHistory].reverse().map((entry, i) => (
                <li key={`${entry.at}-${i}`} className="border-l-2 border-base-300 pl-3">
                  <p className="font-semibold">{STATUS_LABEL[entry.status]}</p>
                  <p className="text-base-content/70">{formatDate(entry.at)}</p>
                  {entry.note && <p>{entry.note}</p>}
                </li>
              ))}
            </ol>
          </section>

          <section className={card}>
            <h2 className="mb-2 font-display text-xl font-bold">Delivering to</h2>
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
          </section>
        </Reveal>

        <Reveal from="right" delay={120} className="space-y-6">
          <section aria-label="Order summary" className={card}>
            <h2 className="mb-3 font-bold">Items</h2>
            <ul className="mb-4 space-y-2 border-b border-base-300 pb-4 text-sm">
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
              {paymentLabel(order)}
            </p>
          </section>

          {canCancel(order.status) && (
            <CancelOrder order={order} onCancelled={replace}
              onFailed={(message) => {
                setNotice(message);
                reload(); // e.g. the shop confirmed it meanwhile: show the new status
              }} />
          )}
        </Reveal>
      </div>
    </>
  );
}

// The four normal steps. A cancelled or returned order shows that instead.
function Progress({ order }: { order: Order }) {
  if (order.status === 'cancelled' || order.status === 'returned') {
    return <p className="font-semibold">This order was {order.status}.</p>;
  }
  const reached = ORDER_STEPS.indexOf(order.status);
  return (
    <ul className="steps steps-vertical w-full sm:steps-horizontal">
      {ORDER_STEPS.map((step, i) => (
        <li key={step} className={`step text-sm ${i <= reached ? 'step-primary' : ''}`}
          aria-current={i === reached ? 'step' : undefined}>
          {step === 'pending' ? 'Placed' : STATUS_LABEL[step]}
        </li>
      ))}
    </ul>
  );
}

type CancelProps = { order: Order; onCancelled: (order: Order) => void; onFailed: (message: string) => void };

// Two steps (ask, then confirm) so a stray tap can't cancel an order.
function CancelOrder({ order, onCancelled, onFailed }: CancelProps) {
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');

  // Next.js keeps a left page alive: close the question on the way out.
  useLayoutEffect(
    () => () => {
      setAsking(false);
      setProblem('');
    },
    [],
  );

  const cancel = async () => {
    setBusy(true);
    setProblem('');
    try {
      const { data } = await authFetch<Order>(`/orders/${order._id}/cancel`, {
        method: 'PATCH',
        body: { reason: reason.trim() || undefined },
      });
      toast.success(`Order ${order.orderNumber} cancelled.${order.paymentStatus === 'paid' ? ' The shop will refund your payment.' : ''}`);
      onCancelled(data);
    } catch (error) {
      const reachable = error instanceof ApiError && error.status > 0 && error.status < 500;
      if (reachable) {
        toast.error(error.message);
        onFailed(error.message);
      } else {
        setProblem('Cannot reach the server. Please try again.');
        toast.error('Cannot reach the server. Please try again.');
      }
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={card}>
      <h2 className="mb-1 font-bold">Changed your mind?</h2>
      <p className="mb-4 text-sm text-base-content/70">You can cancel until the shop confirms your order.</p>
      {!asking ? (
        <button type="button" onClick={() => setAsking(true)} className="press btn w-full rounded-full border-error text-error">
          Cancel order
        </button>
      ) : (
        <div className="space-y-3">
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold">Reason (optional)</span>
            <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300}
              className="input w-full rounded-full border-base-300 bg-base-100 text-base" />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="button" onClick={cancel} disabled={busy} className="press btn btn-error flex-1 rounded-full whitespace-nowrap">
              {busy && <span className="loading loading-spinner loading-sm" />}
              Yes, cancel it
            </button>
            <button type="button" onClick={() => setAsking(false)} disabled={busy}
              className="press btn flex-1 rounded-full border-base-300 bg-base-100 whitespace-nowrap">
              Keep my order
            </button>
          </div>
        </div>
      )}
      {problem && (
        <p className="mt-3 text-sm font-medium text-error">
          {problem}
        </p>
      )}
    </section>
  );
}
