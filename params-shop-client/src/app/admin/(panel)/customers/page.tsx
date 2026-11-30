import type { Metadata } from 'next';
import { Suspense } from 'react';
import AdminCustomerList from '@/components/admin/AdminCustomerList';

export const metadata: Metadata = { title: 'Admin customers' };

// Loads in the browser behind AdminGate (see ../layout.tsx).
export const instant = false;

// <Suspense>: the list reads its filters from the URL, known only at request time.
export default function AdminCustomersPage() {
  return (
    <Suspense fallback={<div className="skeleton h-96 rounded-3xl" />}>
      <AdminCustomerList />
    </Suspense>
  );
}
