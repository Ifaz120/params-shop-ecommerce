import type { Metadata } from 'next';
import { Suspense } from 'react';
import CustomerLogin from '@/components/auth/CustomerLogin';

export const metadata: Metadata = { title: 'Sign in' };

// <Suspense>: the page reads ?next= from the URL, which is only known at request time.
export default function LoginPage() {
  return (
    <Suspense fallback={<div className="skeleton mx-auto h-72 max-w-md rounded-3xl" />}>
      <CustomerLogin />
    </Suspense>
  );
}
