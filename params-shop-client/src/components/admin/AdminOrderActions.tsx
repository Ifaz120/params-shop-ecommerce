'use client';
// The two things an admin can change on an order: its status, and the courier / tracking number.
// Every change asks the server, then loads the order again, so the page shows what was really saved.
import { useLayoutEffect, useState } from 'react';
import { canEditShipment, NEXT_ACTIONS } from '@/lib/adminOrders';
import { ApiError } from '@/lib/api';
import { isAwaitingPayment } from '@/lib/orders';
import { authFetch } from '@/lib/session';
import type { AdminOrder, OrderStatus } from '@/types/order';

type Props = {
  order: AdminOrder;
  // Called after every attempt, successful or not. `problem` is the server's refusal, if any.
  onDone: (message: { text: string; isError: boolean }) => Promise<void>;
};

const card = 'surface p-4 break-words sm:p-6';
const field = 'input w-full rounded-full border-base-300 bg-base-100 text-base';

function useSave(order: AdminOrder, onDone: Props['onDone']) {
  const [busy, setBusy] = useState(false);
  const save = async (path: 'status' | 'shipment', body: object, success: string) => {
    setBusy(true);
    try {
      await authFetch(`/orders/${order._id}/${path}`, { method: 'PATCH', body });
      await onDone({ text: success, isError: false });
    } catch (error) {
      const refused = error instanceof ApiError && error.status > 0 && error.status < 500;
      // Unreachable server: we can't know whether it was saved, so reload and let the admin look.
      await onDone({ text: refused ? error.message : 'Cannot reach the server. Check the status before trying again.', isError: true });
    } finally {
      setBusy(false);
    }
  };
  return { busy, save };
}

// Only filled-in fields are sent: the server rejects empty ones.
const courierBody = (courier: string, trackingNumber: string) => ({
  courier: courier.trim() || undefined,
  trackingNumber: trackingNumber.trim() || undefined,
});

export function StatusActions({ order, onDone }: Props) {
  const { busy, save } = useSave(order, onDone);
  // The action being confirmed. Two steps, because a status can't be undone.
  const [chosen, setChosen] = useState<OrderStatus | null>(null);
  const [note, setNote] = useState('');
  const [courier, setCourier] = useState('');
  const [trackingNumber, setTrackingNumber] = useState('');

  // Next.js keeps a left page alive: close the question on the way out.
  useLayoutEffect(() => () => setChosen(null), []);

  // An online order can't be confirmed before it is paid (the server refuses too). Cancelling stays possible.
  const awaitingPayment = isAwaitingPayment(order);
  const actions = NEXT_ACTIONS[order.status].filter((a) => !(awaitingPayment && a.to === 'confirmed'));
  const action = actions.find((a) => a.to === chosen);

  const submit = (event: React.FormEvent) => {
    event.preventDefault();
    if (!action) return;
    save('status', {
      status: action.to,
      note: note.trim() || undefined,
      ...(action.to === 'shipped' && courierBody(courier, trackingNumber)),
    }, `${order.orderNumber} is now ${action.to}.`);
  };

  return (
    <section className={card}>
      <h2 className="mb-1 font-bold">Update status</h2>
      {!actions.length ? (
        <p className="text-sm text-base-content/70">This order is finished. Its status can’t change any more.</p>
      ) : !action ? (
        <>
          <p className="mb-4 text-sm text-base-content/70">
            {awaitingPayment
              ? 'Waiting for the customer’s online payment. You can confirm the order once it is paid.'
              : order.status === 'pending' ? 'Call the customer, then confirm or cancel.' : 'Choose what happened next.'}
          </p>
          <div className="space-y-2">
            {actions.map((a) => (
              <button key={a.to} type="button" onClick={() => setChosen(a.to)}
                className={`press btn btn-lg w-full rounded-full text-base ${a.danger ? 'border-0 bg-error/10 text-error' : 'btn-primary'}`}>
                {a.label}
              </button>
            ))}
          </div>
        </>
      ) : (
        <form onSubmit={submit} className="space-y-3">
          <p className="text-sm text-base-content/70">
            {action.to === 'cancelled' || action.to === 'returned'
              ? `The items go back into stock. This can’t be undone.${order.paymentMethod === 'online' && order.paymentStatus === 'paid' ? ' The customer’s online payment is not returned automatically: refund it from the Payment card afterwards.' : ''}`
              : 'This can’t be undone.'}
          </p>
          {action.to === 'shipped' && (
            <>
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold">Courier (optional)</span>
                <input value={courier} onChange={(e) => setCourier(e.target.value)} minLength={2} maxLength={60}
                  placeholder="e.g. Pathao" className={field} />
              </label>
              <label className="block">
                <span className="mb-1.5 block text-sm font-semibold">Tracking number (optional)</span>
                <input value={trackingNumber} onChange={(e) => setTrackingNumber(e.target.value)} minLength={2} maxLength={60}
                  className={field} />
              </label>
            </>
          )}
          <label className="block">
            <span className="mb-1.5 block text-sm font-semibold">Note (optional, the customer sees it)</span>
            <input value={note} onChange={(e) => setNote(e.target.value)} maxLength={300} className={field} />
          </label>
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busy}
              className={`press btn flex-1 rounded-full whitespace-nowrap ${action.danger ? 'btn-error' : 'btn-primary'}`}>
              {busy && <span className="loading loading-spinner loading-sm" />}
              {action.label}
            </button>
            <button type="button" onClick={() => setChosen(null)} disabled={busy}
              className="press btn flex-1 rounded-full border-base-300 bg-base-100">
              Back
            </button>
          </div>
        </form>
      )}
    </section>
  );
}

// Add or correct the courier details after confirming (also after shipping).
export function ShipmentForm({ order, onDone }: Props) {
  const { busy, save } = useSave(order, onDone);
  const [courier, setCourier] = useState(order.shipment.courier ?? '');
  const [trackingNumber, setTrackingNumber] = useState(order.shipment.trackingNumber ?? '');

  if (!canEditShipment(order.status)) return null;
  const body = courierBody(courier, trackingNumber);

  return (
    <form className={`${card} space-y-3`}
      onSubmit={(event) => {
        event.preventDefault();
        save('shipment', body, 'Courier details saved.');
      }}>
      <h2 className="font-bold">Courier details</h2>
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold">Courier</span>
        <input value={courier} onChange={(e) => setCourier(e.target.value)} minLength={2} maxLength={60} className={field} />
      </label>
      <label className="block">
        <span className="mb-1.5 block text-sm font-semibold">Tracking number</span>
        <input value={trackingNumber} onChange={(e) => setTrackingNumber(e.target.value)} minLength={2} maxLength={60}
          className={field} />
      </label>
      <button type="submit" disabled={busy || (!body.courier && !body.trackingNumber)}
        className="press btn w-full rounded-full border-base-300 bg-base-100">
        {busy && <span className="loading loading-spinner loading-sm" />}
        Save courier details
      </button>
    </form>
  );
}
