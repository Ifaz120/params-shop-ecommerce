'use client';
// The payment panel on /orders/<id> for online orders: "Pay now", and what happened when the customer
// came back from the payment page (?payment=...). The words depend on the ORDER's real payment status,
// never only on the address, so typing ?payment=paid by hand proves nothing.
import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import { useToast } from '@/components/ui/Feedback';
import { ApiError } from '@/lib/api';
import { ONLINE_PAYMENT_MINUTES, isAwaitingPayment } from '@/lib/orders';
import { paymentErrorMessage, startPayment, type PaymentResult } from '@/lib/payments';
import type { Order } from '@/types/order';

const card = 'mb-6 rounded-3xl bg-base-200 p-5 break-words sm:p-6'; // sits above the order's two columns
const RECHECK_EVERY_MS = 5000;
const RECHECK_TIMES = 12; // about a minute

export default function PayOnline({ order, result, reload }: { order: Order; result: PaymentResult | null; reload: () => void }) {
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  const awaiting = isAwaitingPayment(order);
  const confirming = awaiting && result === 'pending';

  // Next.js keeps a left page alive: forget old messages on the way out.
  useLayoutEffect(
    () => () => {
      setBusy(false);
      setProblem('');
    },
    [],
  );

  // Tell the customer, once, how the payment went (the words follow the order's REAL state, see above).
  const told = useRef<string | null>(null);
  useEffect(() => {
    if (!result || order.paymentMethod !== 'online' || told.current === `${order._id}:${result}`) return;
    if (result === 'paid' && order.paymentStatus === 'paid') toast.success('Payment received. Thank you!');
    else if (result === 'failed' && awaiting) toast.error('Your payment did not go through. You can try again.');
    else if (result === 'cancelled' && awaiting) toast.info('You cancelled the payment. Your order is still waiting for it.');
    else if (result === 'error' && awaiting) toast.error('We could not open the payment page. Please try again.');
    else if (result === 'pending' && awaiting) toast.info('Confirming your payment…');
    else return;
    told.current = `${order._id}:${result}`;
  }, [result, order._id, order.paymentMethod, order.paymentStatus, awaiting, toast]);

  // The gateway told us "paid" but we couldn't check yet: its own call usually lands within seconds. Look again.
  const tries = useRef(0);
  useEffect(() => {
    if (!confirming) return;
    tries.current = 0;
    const timer = setInterval(() => {
      tries.current += 1;
      if (tries.current > RECHECK_TIMES) clearInterval(timer);
      else reload();
    }, RECHECK_EVERY_MS);
    return () => clearInterval(timer);
  }, [confirming, reload]);

  if (order.paymentMethod !== 'online') return null;

  if (order.paymentStatus === 'refunded') {
    return (
      <section className={card} role="status">
        <h2 className="mb-1 font-bold">Your payment was refunded</h2>
        <p className="text-sm">
          The shop has sent the money back to the card or wallet you paid with. Banks usually need a few working days to show it.
        </p>
      </section>
    );
  }

  // Paid after the order was cancelled (e.g. it sat unpaid too long): the money is with us, the shop must give it back.
  if (order.paymentStatus === 'paid' && (order.status === 'cancelled' || order.status === 'returned')) {
    return (
      <section className={card} role="status">
        <h2 className="mb-1 font-bold">Payment received</h2>
        <p className="text-sm">This order was {order.status}, so the shop will refund your payment. Contact the shop if you have questions.</p>
      </section>
    );
  }
  if (order.paymentStatus === 'paid') {
    return result === 'paid' ? (
      <section className={card} role="status">
        <h2 className="mb-1 font-bold">Payment received. Thank you!</h2>
        <p className="text-sm">The shop will check your order and get it ready.</p>
      </section>
    ) : null;
  }
  if (!awaiting) return null;

  const pay = async () => {
    setBusy(true);
    setProblem('');
    try {
      const url = await startPayment(order._id);
      toast.info('Opening the payment page…');
      window.location.assign(url); // leaves the site: no need to stop the spinner
    } catch (error) {
      setBusy(false);
      setProblem(paymentErrorMessage(error));
      toast.error(paymentErrorMessage(error));
      if (error instanceof ApiError && error.status === 400) reload(); // e.g. the time ran out and the order was cancelled
    }
  };

  const headline =
    result === 'error' ? 'We could not open the payment page'
    : result === 'failed' ? 'Your payment did not go through'
    : result === 'cancelled' ? 'You cancelled the payment'
    : confirming ? 'Confirming your payment…'
    : 'Pay for this order';

  return (
    <section className={card} aria-live="polite">
      <h2 className="mb-1 font-bold">{headline}</h2>
      {confirming ? (
        <p className="text-sm text-base-content/70">
          We are waiting for the payment service to confirm it. This usually takes under a minute. If you were charged, you do
          not need to pay again.
        </p>
      ) : (
        <p className="mb-4 text-sm text-base-content/70">
          Your order is kept for {ONLINE_PAYMENT_MINUTES} minutes after you place it. If it is not paid by then, it is cancelled.
        </p>
      )}
      {!confirming && (
        <button type="button" onClick={pay} disabled={busy} className="press btn btn-accent btn-lg w-full rounded-full text-base">
          {busy && <span className="loading loading-spinner loading-sm" />}
          {busy ? 'Opening payment page…' : result ? 'Try paying again' : 'Pay now'}
        </button>
      )}
      {confirming && (
        <button type="button" onClick={reload} className="press btn mt-4 w-full rounded-full border-base-300 bg-base-100">
          Check again
        </button>
      )}
      {problem && (
        <p className="mt-3 text-sm font-medium text-error">
          {problem}
        </p>
      )}
    </section>
  );
}
