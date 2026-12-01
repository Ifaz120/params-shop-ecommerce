import type { Metadata } from 'next';
import { Suspense } from 'react';
import OrderPrint from '@/components/admin/OrderPrint';

export const metadata: Metadata = { title: 'Print order' };

// Loads in the browser behind AdminGate (see ../../../layout.tsx).
export const instant = false;

export default function AdminOrderPrintPage({ params }: PageProps<'/admin/orders/[id]/print'>) {
  return (
    <Suspense fallback={<div className="skeleton h-96 rounded-3xl" />}>
      {params.then(({ id }) => (
        <OrderPrint orderId={id} />
      ))}
    </Suspense>
  );
}
