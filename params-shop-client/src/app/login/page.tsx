import type { Metadata } from 'next';
import { Suspense } from 'react';
import AuthForm from '@/components/auth/AuthForm';

export const metadata: Metadata = { title: 'Log in' };

// <Suspense>: the form reads ?next= from the URL, which is only known at request time.
export default function LoginPage() {
  return (
    <Suspense fallback={<div className="skeleton mx-auto h-96 max-w-md rounded-3xl" />}>
      <AuthForm mode="login" />
    </Suspense>
  );
}
