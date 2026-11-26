import type { Metadata } from 'next';
import { Suspense } from 'react';
import MyOrders from '@/components/orders/MyOrders';

export const metadata: Metadata = { title: 'My orders' };

// <Suspense>: the list reads ?page= from the URL, known only at request time.
export default function OrdersPage() {
  return (
    <Suspense fallback={<div className="skeleton h-96 rounded-3xl" />}>
      <MyOrders />
    </Suspense>
  );
}
