import type { Metadata } from 'next';
import { Suspense } from 'react';
import OrderDetails from '@/components/orders/OrderDetails';
import { readPaymentResult } from '@/lib/payments';

export const metadata: Metadata = { title: 'Order' };

export default function OrderPage({ params, searchParams }: PageProps<'/orders/[id]'>) {
  return (
    <Suspense fallback={<div className="skeleton h-96 rounded-3xl" />}>
      {/* ?payment=... is where the server sends the customer back to after the payment page */}
      {Promise.all([params, searchParams]).then(([{ id }, { payment }]) => (
        <OrderDetails orderId={id} payment={readPaymentResult(typeof payment === 'string' ? payment : undefined)} />
      ))}
    </Suspense>
  );
}
