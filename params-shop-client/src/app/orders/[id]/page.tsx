import type { Metadata } from 'next';
import { Suspense } from 'react';
import OrderDetails from '@/components/orders/OrderDetails';

export const metadata: Metadata = { title: 'Order' };

export default function OrderPage({ params }: PageProps<'/orders/[id]'>) {
  return (
    <Suspense fallback={<div className="skeleton h-96 rounded-3xl" />}>
      {params.then(({ id }) => (
        <OrderDetails orderId={id} />
      ))}
    </Suspense>
  );
}
