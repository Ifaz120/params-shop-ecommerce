'use client';
// /admin/customers/<id>: who they are, how their orders went, where they live, and block / unblock.
import Link from 'next/link';
import { useLayoutEffect, useState } from 'react';
import StatusMessage from '@/components/checkout/StatusMessage';
import { useMyData } from '@/components/orders/useMyData';
import { problemText } from '@/lib/adminProducts';
import { formatPrice } from '@/lib/format';
import { formatDate } from '@/lib/orders';
import { authFetch } from '@/lib/session';
import type { AdminUserDetails } from '@/types/user';
import AdminStatusBadge from './AdminStatusBadge';
import { card, primary, small } from './formStyles';

export default function AdminCustomerDetails({ userId }: { userId: string }) {
  const path = /^[0-9a-f]{24}$/i.test(userId) ? `/users/${userId}` : null;
  const { value, reload, replace } = useMyData<AdminUserDetails>(path);
  const [asking, setAsking] = useState(false);
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  useLayoutEffect(
    () => () => {
      setAsking(false);
      setProblem('');
    },
    [],
  );

  if (value === null) return <div className="skeleton h-96 rounded-3xl" role="status" aria-label="Loading customer" />;
  if (value === 'missing' || value === 'failed') {
    const missing = value === 'missing';
    return (
      <StatusMessage title={missing ? 'Customer not found' : 'We couldn’t load the customer'}
        text={missing ? 'No customer has this address.' : 'Check your connection and try again.'}>
        {missing ? (
          <Link href="/admin/customers" className={primary}>All customers</Link>
        ) : (
          <button type="button" onClick={reload} className={primary}>Try again</button>
        )}
      </StatusMessage>
    );
  }

  const user = value.data;
  const stats = user.orderStats;

  const setBlocked = async (isBlocked: boolean) => {
    setBusy(true);
    setProblem('');
    try {
      await authFetch(`/users/${user._id}`, { method: 'PATCH', body: { isBlocked } });
      replace({ ...user, isBlocked });
      setAsking(false);
    } catch (error) {
      setProblem(problemText(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <p className="mb-2 text-sm">
        <Link href="/admin/customers" className="link link-primary font-semibold">← All customers</Link>
      </p>
      <div className="mb-1 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-3xl font-bold tracking-tight break-words sm:text-4xl">{user.name}</h1>
        {user.isBlocked && <span className="badge badge-error h-auto py-1 font-semibold">Blocked</span>}
        {user.role === 'admin' && <span className="badge badge-neutral h-auto py-1">Admin</span>}
      </div>
      <p className="mb-6 text-sm break-all text-base-content/70">
        {user.email}
        {user.phone && ` · ${user.phone}`} · Joined {formatDate(user.createdAt)}
      </p>

      <ul className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ['Orders', String(stats.total)],
          ['Delivered', `${stats.delivered} · ${formatPrice(stats.deliveredValue)}`],
          ['Cancelled', String(stats.cancelled)],
          ['Returned', String(stats.returned)],
        ].map(([name, amount]) => (
          <li key={name} className="min-w-0 rounded-3xl bg-base-200 p-3.5 sm:p-5">
            <p className="text-sm text-base-content/70">{name}</p>
            <p className="mt-1 font-display text-lg font-bold break-words tabular-nums sm:text-2xl">{amount}</p>
          </li>
        ))}
      </ul>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem]">
        <section className={card}>
          <h2 className="mb-3 font-display text-xl font-bold">Orders</h2>
          {user.recentOrders.length ? (
            <ul className="divide-y divide-base-300">
              {user.recentOrders.map((order) => (
                <li key={order._id}>
                  <Link href={`/admin/orders/${order._id}`}
                    className="flex flex-wrap items-center justify-between gap-x-4 gap-y-1 py-3 hover:underline">
                    <span>
                      <span className="font-mono font-bold whitespace-nowrap">{order.orderNumber}</span>
                      <span className="block text-sm text-base-content/70">{formatDate(order.createdAt)}</span>
                    </span>
                    <span className="ml-auto flex items-center gap-3">
                      <AdminStatusBadge status={order.status} />
                      <span className="font-semibold tabular-nums">{formatPrice(order.totalPrice)}</span>
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          ) : (
            <p className="text-sm text-base-content/70">No orders yet.</p>
          )}
          {stats.total > user.recentOrders.length && (
            <p className="mt-3 text-sm text-base-content/60">
              Showing the {user.recentOrders.length} newest of {stats.total}.
            </p>
          )}
        </section>

        <div className="space-y-6">
          <section className={`${card} break-words`}>
            <h2 className="mb-3 font-bold">Saved addresses</h2>
            {user.addresses.length ? (
              <ul className="space-y-3 text-sm">
                {user.addresses.map((a) => (
                  <li key={a._id}>
                    <b>{a.fullName}</b>, {a.phone}
                    {a.isDefault && <span className="badge badge-sm ml-1 h-auto bg-base-300 py-0.5">Default</span>}
                    <br />
                    {a.addressLine}, {a.area}, {a.district}
                  </li>
                ))}
              </ul>
            ) : (
              <p className="text-sm text-base-content/70">None saved.</p>
            )}
          </section>

          {/* Admins can't be blocked from here: an admin could lock the shop out of itself. */}
          {user.role === 'customer' && (
            <section className={card}>
              <h2 className="mb-1 font-bold">{user.isBlocked ? 'This customer is blocked' : 'Block customer'}</h2>
              <p className="mb-3 text-sm text-base-content/70">
                {user.isBlocked
                  ? 'They can’t sign in, use a cart or order.'
                  : 'A blocked customer can’t sign in, use a cart or order. Orders already placed stay as they are.'}
              </p>
              {user.isBlocked ? (
                <button type="button" disabled={busy} onClick={() => setBlocked(false)} className={small}>
                  Unblock
                </button>
              ) : !asking ? (
                <button type="button" onClick={() => setAsking(true)} className={`${small} text-error`}>
                  Block
                </button>
              ) : (
                <div className="flex flex-wrap gap-2">
                  <button type="button" disabled={busy} onClick={() => setBlocked(true)} className="press btn btn-sm btn-error rounded-full">
                    Yes, block
                  </button>
                  <button type="button" disabled={busy} onClick={() => setAsking(false)} className={small}>
                    Cancel
                  </button>
                </div>
              )}
              {problem && (
                <p role="alert" className="mt-3 text-sm font-medium text-error">
                  {problem}
                </p>
              )}
            </section>
          )}
        </div>
      </div>
    </>
  );
}
