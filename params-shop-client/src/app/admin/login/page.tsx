import type { Metadata } from 'next';
import { Suspense } from 'react';
import AdminLoginForm from '@/components/auth/AdminLoginForm';

export const metadata: Metadata = { title: 'Admin login' };

// <Suspense>: the page reads ?next= from the URL, which is only known at request time.
export default function AdminLoginPage() {
  return (
    <Suspense fallback={<div className="skeleton mx-auto h-72 max-w-md rounded-3xl" />}>
      <AdminLoginForm />
    </Suspense>
  );
}
