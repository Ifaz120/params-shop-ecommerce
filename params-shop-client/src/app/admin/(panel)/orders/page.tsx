import type { Metadata } from 'next';
import { Suspense } from 'react';
import AdminOrderList from '@/components/admin/AdminOrderList';

export const metadata: Metadata = { title: 'Admin orders' };

// Loads in the browser behind AdminGate (see ../layout.tsx).
export const instant = false;

// <Suspense>: the list reads its filters from the URL, known only at request time.
export default function AdminOrdersPage() {
  return (
    <Suspense fallback={<div className="skeleton h-96 rounded-3xl" />}>
      <AdminOrderList />
    </Suspense>
  );
}
