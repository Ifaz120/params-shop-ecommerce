'use client';
// /admin/customers/<id>: who they are, how their orders went, where they live, and block / unblock.
import Link from 'next/link';
import { useLayoutEffect, useState } from 'react';
import StatusMessage from '@/components/checkout/StatusMessage';
import { useConfirm, useToast } from '@/components/ui/Feedback';
import { useMyData } from '@/components/orders/useMyData';
import { problemText } from '@/lib/adminProducts';
import { formatPrice } from '@/lib/format';
import { formatDate } from '@/lib/orders';
import { authFetch } from '@/lib/session';
import type { AdminUserDetails } from '@/types/user';
import AdminStatusBadge from './AdminStatusBadge';
import AdminHeader from './AdminHeader';
import Avatar from './Avatar';
import { card, heading, primary, secondary, small } from './formStyles';
import { PhoneIcon } from './icons';
import Pill from './Pill';

export default function AdminCustomerDetails({ userId }: { userId: string }) {
  const path = /^[0-9a-f]{24}$/i.test(userId) ? `/users/${userId}` : null;
  const { value, reload, replace } = useMyData<AdminUserDetails>(path);
  const toast = useToast();
  const confirm = useConfirm();
  const [busy, setBusy] = useState(false);
  const [problem, setProblem] = useState('');
  useLayoutEffect(
    () => () => {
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
      toast.success(isBlocked ? `${user.name} is blocked.` : `${user.name} can sign in again.`);
    } catch (error) {
      setProblem(problemText(error));
      toast.error(problemText(error));
    } finally {
      setBusy(false);
    }
  };

  const askBlock = async () => {
    const ok = await confirm({
      title: `Block ${user.name}?`,
      text: 'They will not be able to sign in, use a cart or order. Orders already placed stay as they are. You can unblock them any time.',
      confirmLabel: 'Block',
      danger: true,
    });
    if (ok) await setBlocked(true);
  };

  return (
    <>
      <AdminHeader back={{ href: '/admin/customers', label: 'Customers' }} title={user.name}
        badge={user.isBlocked ? <Pill tone="bad">Blocked</Pill> : user.role === 'admin' && <Pill>Admin</Pill>} />

      <section className={`${card} mb-4`}>
        <div className="flex items-center gap-3">
          <Avatar name={user.name} large />
          <p className="min-w-0 text-sm text-base-content/70">
            <span className="block break-all text-base-content">{user.email}</span>
            {user.phone && <span className="block">{user.phone}</span>}
            <span className="block">Joined {formatDate(user.createdAt)}</span>
          </p>
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          {user.phone && (
            <a href={`tel:${user.phone}`} className="press btn btn-accent h-12 flex-1 rounded-full sm:flex-none">
              <PhoneIcon />
              Call
            </a>
          )}
          <a href={`mailto:${user.email}`} className={`${secondary} flex-1 sm:flex-none`}>Email</a>
        </div>
      </section>

      <ul className="mb-6 grid grid-cols-2 gap-3 lg:grid-cols-4">
        {[
          ['Orders', String(stats.total)],
          ['Delivered', `${stats.delivered} · ${formatPrice(stats.deliveredValue)}`],
          ['Cancelled', String(stats.cancelled)],
          ['Returned', String(stats.returned)],
        ].map(([name, amount]) => (
          <li key={name} className="surface min-w-0 p-3.5 sm:p-4">
            <p className="text-sm text-base-content/70">{name}</p>
            <p className="mt-1 font-display text-lg font-bold break-words tabular-nums sm:text-2xl">{amount}</p>
          </li>
        ))}
      </ul>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-[minmax(0,1fr)_21rem] xl:gap-6">
        <section className={card}>
          <h2 className={heading}>Orders</h2>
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

        <div className="space-y-4">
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
              ) : (
                <button type="button" disabled={busy} onClick={() => void askBlock()} className={`${small} text-error`}>
                  {busy && <span className="loading loading-spinner loading-sm" />}
                  Block
                </button>
              )}
              {problem && (
                <p className="mt-3 text-sm font-medium text-error">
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
