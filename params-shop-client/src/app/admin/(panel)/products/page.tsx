import type { Metadata } from 'next';
import { Suspense } from 'react';
import AdminProductList from '@/components/admin/AdminProductList';

export const metadata: Metadata = { title: 'Admin products' };

// Loads in the browser behind AdminGate (see ../layout.tsx).
export const instant = false;

// <Suspense>: the list reads ?search= and ?page= from the URL, known only at request time.
export default function AdminProductsPage() {
  return (
    <Suspense fallback={<div className="skeleton h-96 rounded-3xl" />}>
      <AdminProductList />
    </Suspense>
  );
}
