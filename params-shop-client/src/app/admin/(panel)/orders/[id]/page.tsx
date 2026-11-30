import type { Metadata } from 'next';
import { Suspense } from 'react';
import AdminOrderDetails from '@/components/admin/AdminOrderDetails';

export const metadata: Metadata = { title: 'Admin order' };

// Loads in the browser behind AdminGate (see ../../layout.tsx).
export const instant = false;

export default function AdminOrderPage({ params }: PageProps<'/admin/orders/[id]'>) {
  return (
    <Suspense fallback={<div className="skeleton h-96 rounded-3xl" />}>
      {params.then(({ id }) => (
        <AdminOrderDetails orderId={id} />
      ))}
    </Suspense>
  );
}
