'use client';
// The Payment card on /admin/orders/<id> for online orders: what was paid, and the refund (start it, follow it).
// A refund is the admin's decision: it only appears once the order is cancelled or returned.
import { useLayoutEffect, useState } from 'react';
import { useToast } from '@/components/ui/Feedback';
import { useMyData } from '@/components/orders/useMyData';
import { ApiError } from '@/lib/api';
import { formatPrice } from '@/lib/format';
import { formatDate } from '@/lib/orders';
import { authFetch } from '@/lib/session';
import type { AdminOrder, AdminPayment } from '@/types/order';
import { field } from './formStyles';
import Pill from './Pill';

const card = 'surface p-4 break-words sm:p-6';
const heading = 'mb-3 font-display text-lg font-bold tracking-tight';

type Props = { order: AdminOrder; onDone: (message: { text: string; isError: boolean }) => Promise<void> };

export default function AdminPayment({ order, onDone }: Props) {
  const { value, reload } = useMyData<AdminPayment[]>(`/payments/orders/${order._id}`);
  const toast = useToast();
  const [asking, setAsking] = useState(false);
  const [reason, setReason] = useState('');
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  useLayoutEffect(
    () => () => {
      setAsking(false);
      setProblem('');
    },
    [],
  );

  if (value === null) return <div className="skeleton h-32 rounded-3xl" role="status" aria-label="Loading payment" />;
  if (value === 'failed' || value === 'missing') {
    return (
      <section className={card}>
        <h2 className={heading}>Payment</h2>
        <p className="text-sm text-error">The payment details could not be loaded.</p>
        <button type="button" onClick={reload} className="link mt-2 text-sm font-semibold">Try again</button>
      </section>
    );
  }

  const attempts = value.data;
  // The payment that counts: the one that went through (paid, or paid and refunded since).
  const paid = attempts.find((p) => p.status === 'succeeded' || p.status === 'refunded');
  const refund = paid?.refund ?? null;
  const closed = order.status === 'cancelled' || order.status === 'returned';
  const canRefund = !!paid && order.paymentStatus === 'paid' && closed;

  const run = async (path: 'refund' | 'refund/check', body: object | undefined, success: string) => {
    setBusy(true);
    setProblem('');
    try {
      await authFetch(`/payments/orders/${order._id}/${path}`, { method: 'POST', body });
      setAsking(false);
      setReason('');
      await onDone({ text: success, isError: false });
      reload();
    } catch (error) {
      const refused = error instanceof ApiError && error.status > 0;
      const text = refused ? error.message : 'Cannot reach the server. Check the payment before trying again.';
      setProblem(text);
      toast.error(text);
      reload();
    } finally {
      setBusy(false);
    }
  };

  return (
    <section className={card} aria-live="polite">
      <h2 className={heading}>Payment</h2>

      {!paid ? (
        <p className="text-sm text-base-content/80">
          {order.paymentStatus === 'unpaid'
            ? `Nothing received yet${attempts.length ? ` (${attempts.length} ${attempts.length === 1 ? 'attempt' : 'attempts'} so far)` : ''}.`
            : 'No successful payment is recorded for this order.'}
        </p>
      ) : (
        <>
          <p className="flex flex-wrap items-center gap-2">
            <b className="font-display text-xl tabular-nums">{formatPrice(paid.amount)}</b>
            {refund?.status === 'refunded' ? <Pill tone="quiet">Refunded</Pill>
              : refund ? <Pill tone="warn">Refund {refund.status === 'failed' ? 'failed' : 'on its way'}</Pill>
              : <Pill tone="good">Paid online</Pill>}
            {paid.riskLevel === '1' && <Pill tone="bad">Flagged risky by SSLCommerz</Pill>}
          </p>
          <p className="mt-1 text-sm text-base-content/70">
            {paid.paymentMethod ? `${paid.paymentMethod} · ` : ''}paid {formatDate(paid.updatedAt)}
          </p>
          <p className="mt-1 font-mono text-xs break-all text-base-content/50">{paid.transactionId}</p>
        </>
      )}

      {refund && (
        <div className="mt-4 rounded-2xl bg-base-300/40 px-4 py-3 text-sm">
          {refund.status === 'processing' && (
            <>
              <p className="font-semibold">Refund of {formatPrice(refund.amount ?? 0)} sent to the bank</p>
              <p className="text-base-content/70">
                Asked {refund.requestedAt ? formatDate(refund.requestedAt) : ''}. The bank usually needs a few working days to return it.
              </p>
              <button type="button" disabled={busy} onClick={() => run('refund/check', undefined, 'Refund status updated.')}
                className="press btn btn-sm mt-3 rounded-full border-base-300 bg-base-100">
                {busy && <span className="loading loading-spinner loading-xs" />}
                Check refund status
              </button>
            </>
          )}
          {refund.status === 'refunded' && (
            <p className="font-semibold">
              Refunded {formatPrice(refund.amount ?? 0)}
              {refund.completedAt ? ` on ${formatDate(refund.completedAt)}` : ''}
            </p>
          )}
          {refund.status === 'failed' && (
            <>
              <p className="font-semibold text-error">The last refund did not go through</p>
              {refund.error && <p className="text-base-content/80">{refund.error}</p>}
            </>
          )}
          {refund.reason && refund.status !== 'failed' && <p className="mt-1 text-base-content/70">Reason: {refund.reason}</p>}
        </div>
      )}

      {paid && !refund && !closed && (
        <p className="mt-4 text-sm text-base-content/70">To refund this payment, cancel or return the order first.</p>
      )}

      {canRefund && (
        <div className="mt-4">
          {!asking ? (
            <button type="button" onClick={() => setAsking(true)}
              className="press btn btn-lg w-full rounded-full border-0 bg-error/10 text-base text-error">
              {refund?.status === 'failed' ? 'Try the refund again' : `Refund ${formatPrice(order.totalPrice)}`}
            </button>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-base-content/70">
                The full {formatPrice(order.totalPrice)} (items and delivery) goes back to the customer’s card or wallet. This can’t be undone.
              </p>
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold">Reason (optional)</span>
                <input value={reason} onChange={(e) => setReason(e.target.value)} maxLength={300} className={field} />
              </label>
              <div className="flex flex-wrap gap-2">
                <button type="button" disabled={busy}
                  onClick={() => run('refund', reason.trim() ? { reason: reason.trim() } : {}, 'Refund started.')}
                  className="press btn btn-error flex-1 rounded-full whitespace-nowrap">
                  {busy && <span className="loading loading-spinner loading-sm" />}
                  Yes, refund it
                </button>
                <button type="button" disabled={busy} onClick={() => setAsking(false)}
                  className="press btn flex-1 rounded-full border-base-300 bg-base-100">
                  Back
                </button>
              </div>
            </div>
          )}
        </div>
      )}
      {problem && <p className="mt-3 text-sm font-medium text-error">{problem}</p>}
    </section>
  );
}
