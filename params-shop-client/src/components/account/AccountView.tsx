'use client';
// /account: your details on the left, your saved delivery addresses on the right (stacked on phones).
import Link from 'next/link';
import StatusMessage from '@/components/checkout/StatusMessage';
import { useMyData } from '@/components/orders/useMyData';
import { loginHref } from '@/lib/redirect';
import type { Profile } from '@/types/user';
import AddressBook from './AddressBook';
import ProfileForm from './ProfileForm';

const button = 'press btn btn-primary rounded-full';

export default function AccountView() {
  const { status, value, reload, replace } = useMyData<Profile>('/users/me');

  if (status === 'guest') {
    return (
      <StatusMessage title="My account" text="Sign in to see your account.">
        <Link href={loginHref('/account')} className={button}>
          Sign in
        </Link>
      </StatusMessage>
    );
  }
  if (value === null) {
    return (
      <div className="grid grid-cols-[minmax(0,1fr)] gap-6 lg:grid-cols-[22rem_minmax(0,1fr)]" role="status" aria-label="Loading your account">
        <div className="skeleton h-80 rounded-3xl" />
        <div className="skeleton h-80 rounded-3xl" />
      </div>
    );
  }
  if (value === 'failed' || value === 'missing') {
    return (
      <StatusMessage title="We couldn’t load your account" text="Check your connection and try again.">
        <button type="button" onClick={reload} className={button}>
          Try again
        </button>
      </StatusMessage>
    );
  }

  const profile = value.data;
  return (
    <>
      <h1 className="mb-6 font-display text-3xl font-bold tracking-tight sm:text-4xl">My account</h1>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[22rem_minmax(0,1fr)] lg:gap-10">
        <ProfileForm profile={profile} onSaved={replace} />
        <AddressBook addresses={profile.addresses} onChange={(addresses) => replace({ ...profile, addresses })} />
      </div>
    </>
  );
}
