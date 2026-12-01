import type { Metadata } from 'next';
import { Suspense } from 'react';
import AdminInventory from '@/components/admin/AdminInventory';

export const metadata: Metadata = { title: 'Admin inventory' };

// Loads in the browser behind AdminGate (see ../layout.tsx).
export const instant = false;

// <Suspense>: the list reads ?view=, ?search= and ?page= from the URL, known only at request time.
export default function AdminInventoryPage() {
  return (
    <Suspense fallback={<div className="skeleton h-96 rounded-3xl" />}>
      <AdminInventory />
    </Suspense>
  );
}
