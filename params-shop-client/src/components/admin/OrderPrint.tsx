'use client';
// /admin/orders/<id>/print: the two papers for a parcel.
//   - Invoice: what was bought and what it costs (for the customer)
//   - Packing slip: what to put in the box and where it goes, without item prices
// "Print" opens the browser's print window, which can also save a PDF. Only the paper itself is printed
// (see the print rules in globals.css). It is always black on white, also in the dark theme.
import Link from 'next/link';
import { useState } from 'react';
import StatusMessage from '@/components/checkout/StatusMessage';
import { useMyData } from '@/components/orders/useMyData';
import { formatPrice } from '@/lib/format';
import { formatDate } from '@/lib/orders';
import type { AdminOrder } from '@/types/order';
import type { PublicSettings } from '@/types/settings';
import AdminHeader from './AdminHeader';
import { chip, primary } from './formStyles';

const PAPERS = [
  { key: 'invoice', label: 'Invoice' },
  { key: 'slip', label: 'Packing slip' },
] as const;
type Paper = (typeof PAPERS)[number]['key'];

export default function OrderPrint({ orderId }: { orderId: string }) {
  const order = useMyData<AdminOrder>(/^[0-9a-f]{24}$/i.test(orderId) ? `/orders/${orderId}` : null);
  const store = useMyData<PublicSettings>('/settings');
  const [paper, setPaper] = useState<Paper>('invoice');

  if (order.value === null || store.value === null) {
    return <div className="skeleton h-96 rounded-3xl" role="status" aria-label="Loading order" />;
  }
  if (typeof order.value === 'string' || typeof store.value === 'string') {
    const missing = order.value === 'missing';
    return (
      <StatusMessage title={missing ? 'Order not found' : 'We couldn’t load the order'}
        text={missing ? 'No order has this address.' : 'Check your connection and try again.'}>
        {missing ? (
          <Link href="/admin/orders" className="press btn btn-primary rounded-full">All orders</Link>
        ) : (
          <button type="button" onClick={() => { order.reload(); store.reload(); }} className="press btn btn-primary rounded-full">
            Try again
          </button>
        )}
      </StatusMessage>
    );
  }

  const data = order.value.data;
  return (
    <>
      <div className="print:hidden">
        <AdminHeader back={{ href: `/admin/orders/${data._id}`, label: data.orderNumber }} title="Print">
          <button type="button" onClick={() => window.print()} className={primary}>Print</button>
        </AdminHeader>
        <div role="group" aria-label="Which paper" className="mb-4 flex gap-2">
          {PAPERS.map(({ key, label }) => (
            <button key={key} type="button" onClick={() => setPaper(key)} aria-pressed={paper === key}
              aria-current={paper === key ? 'page' : undefined} className={`${chip} cursor-pointer`}>
              {label}
            </button>
          ))}
        </div>
      </div>
      <Sheet order={data} store={store.value.data} paper={paper} />
    </>
  );
}

function Sheet({ order, store, paper }: { order: AdminOrder; store: PublicSettings; paper: Paper }) {
  const a = order.deliveryAddress;
  const invoice = paper === 'invoice';
  // A cancelled or returned order must never look like something to deliver and collect money for.
  const stopped = order.status === 'cancelled' || order.status === 'returned';
  const toCollect = !stopped && order.paymentMethod === 'cod' && order.paymentStatus !== 'paid';
  const units = order.items.reduce((sum, item) => sum + item.quantity, 0);
  const contact = [store.contact.address, store.contact.phone, store.contact.email].filter(Boolean);
  const { courier, trackingNumber } = order.shipment;

  return (
    <article className="mx-auto max-w-3xl rounded-2xl border border-neutral-200 bg-white p-5 text-sm break-words text-neutral-900 sm:p-8 print:max-w-none print:rounded-none print:border-0 print:p-0">
      {stopped && (
        <p className="mb-4 border-2 border-neutral-900 px-3 py-2 text-center text-base font-bold uppercase">
          This order was {order.status}
        </p>
      )}
      <header className="flex flex-wrap items-start justify-between gap-4 border-b-2 border-neutral-900 pb-4">
        <div className="min-w-0">
          {store.logo && /^https?:\/\//i.test(store.logo) && (
            // A plain <img>: it is already loaded when the print window opens.
            // eslint-disable-next-line @next/next/no-img-element
            <img src={store.logo} alt="" className="mb-2 h-10 w-auto max-w-40 object-contain" />
          )}
          <p className="font-display text-xl font-bold">{store.storeName}</p>
          {contact.map((line) => <p key={line} className="text-neutral-600">{line}</p>)}
        </div>
        <div className="sm:text-right">
          <h2 className="font-display text-2xl font-bold">{invoice ? 'Invoice' : 'Packing slip'}</h2>
          <p className="font-mono text-base font-semibold">{order.orderNumber}</p>
          <p className="text-neutral-600">{formatDate(order.createdAt)}</p>
        </div>
      </header>

      <div className="grid gap-4 py-4 sm:grid-cols-2">
        <section>
          <h3 className="text-xs font-bold tracking-widest text-neutral-500 uppercase">Deliver to</h3>
          <p className={`font-bold ${invoice ? '' : 'text-lg'}`}>{a.fullName}</p>
          <p className={invoice ? '' : 'text-lg font-semibold'}>{a.phone}</p>
          <p>{a.addressLine}, {a.area}, {a.district}</p>
          {!invoice && a.note && <p className="mt-1">Note: {a.note}</p>}
        </section>
        <section className="sm:text-right">
          <h3 className="text-xs font-bold tracking-widest text-neutral-500 uppercase">
            {invoice ? 'Payment' : 'Parcel'}
          </h3>
          {invoice ? (
            <>
              <p>{order.paymentMethod === 'cod' ? 'Cash on Delivery' : 'Online payment'}</p>
              <p>{order.paymentStatus === 'paid' ? 'Paid' : 'Not paid yet'}</p>
            </>
          ) : (
            <>
              <p>{order.shippingZone === 'inside_dhaka' ? 'Inside Dhaka' : 'Outside Dhaka'}</p>
              <p>{units} {units === 1 ? 'item' : 'items'}</p>
              {courier && <p>{courier}</p>}
              {trackingNumber && <p className="font-mono">{trackingNumber}</p>}
            </>
          )}
        </section>
      </div>

      <table className="w-full border-collapse">
        <thead>
          <tr className="border-b border-neutral-900 text-left">
            {!invoice && <th className="w-8 py-2"><span className="sr-only">Packed</span></th>}
            <th className="py-2 pr-2">Item</th>
            <th className="w-12 py-2 text-right">Qty</th>
            {invoice && <th className="hidden w-28 py-2 text-right sm:table-cell">Price</th>}
            {invoice && <th className="w-24 py-2 text-right">Amount</th>}
          </tr>
        </thead>
        <tbody>
          {order.items.map((item) => (
            <tr key={item.variant} className="break-inside-avoid border-b border-neutral-200 align-top">
              {/* an empty box to tick while packing */}
              {!invoice && <td className="py-2"><span className="block size-4 border border-neutral-900" /></td>}
              <td className="py-2 pr-2">
                <p className="font-semibold">{item.name}</p>
                <p className="text-neutral-600">
                  {[item.variantTitle !== 'Default' && item.variantTitle, item.sku].filter(Boolean).join(' · ')}
                </p>
              </td>
              <td className={`py-2 text-right tabular-nums ${invoice ? '' : 'text-base font-bold'}`}>{item.quantity}</td>
              {invoice && <td className="hidden py-2 text-right tabular-nums sm:table-cell">{formatPrice(item.price)}</td>}
              {invoice && <td className="py-2 text-right tabular-nums">{formatPrice(item.price * item.quantity)}</td>}
            </tr>
          ))}
        </tbody>
      </table>

      {invoice && (
        <dl className="mt-3 ml-auto max-w-64 break-inside-avoid space-y-1 tabular-nums">
          <div className="flex justify-between gap-4"><dt>Subtotal</dt><dd>{formatPrice(order.itemsPrice)}</dd></div>
          <div className="flex justify-between gap-4">
            <dt>Delivery</dt><dd>{order.shippingPrice ? formatPrice(order.shippingPrice) : 'Free'}</dd>
          </div>
          <div className="flex justify-between gap-4 border-t border-neutral-900 pt-1 text-lg font-bold">
            <dt>Total</dt><dd>{formatPrice(order.totalPrice)}</dd>
          </div>
        </dl>
      )}

      {toCollect && (
        <p className="mt-4 flex break-inside-avoid items-center justify-between gap-3 border-2 border-neutral-900 px-4 py-3 text-lg font-bold">
          <span>Cash to collect</span>
          <span className="tabular-nums">{formatPrice(order.totalPrice)}</span>
        </p>
      )}
      {invoice && !stopped && <p className="mt-6 text-center text-neutral-600">Thank you for your order.</p>}
    </article>
  );
}
