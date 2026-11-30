import type { Metadata } from 'next';
import { Suspense } from 'react';
import AdminCustomerDetails from '@/components/admin/AdminCustomerDetails';

export const metadata: Metadata = { title: 'Customer' };

// Loads in the browser behind AdminGate (see ../../layout.tsx).
export const instant = false;

export default function AdminCustomerPage({ params }: PageProps<'/admin/customers/[id]'>) {
  return (
    <Suspense fallback={<div className="skeleton h-96 rounded-3xl" />}>
      {params.then(({ id }) => (
        <AdminCustomerDetails userId={id} />
      ))}
    </Suspense>
  );
}
