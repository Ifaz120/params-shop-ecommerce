import type { Metadata } from 'next';
import { Suspense } from 'react';
import AdminProductEditor from '@/components/admin/AdminProductEditor';

export const metadata: Metadata = { title: 'Edit product' };

// Loads in the browser behind AdminGate (see ../../layout.tsx).
export const instant = false;

export default function EditProductPage({ params }: PageProps<'/admin/products/[id]'>) {
  return (
    <Suspense fallback={<div className="skeleton h-96 rounded-3xl" />}>
      {params.then(({ id }) => (
        <AdminProductEditor productId={id} />
      ))}
    </Suspense>
  );
}
