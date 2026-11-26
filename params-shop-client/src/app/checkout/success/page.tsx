import type { Metadata } from 'next';
import { Suspense } from 'react';
import OrderPlaced from '@/components/checkout/OrderPlaced';

export const metadata: Metadata = { title: 'Order placed' };

export default function SuccessPage({ searchParams }: PageProps<'/checkout/success'>) {
  return (
    <Suspense fallback={<div className="skeleton h-96 rounded-3xl" />}>
      {searchParams.then(({ order }) => (
        <OrderPlaced orderId={typeof order === 'string' ? order : ''} />
      ))}
    </Suspense>
  );
}
