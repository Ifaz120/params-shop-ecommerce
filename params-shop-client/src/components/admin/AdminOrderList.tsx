'use client';
// /admin/orders: every order, newest first, 20 per page. Filter by status, search by Order Number or phone.
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import StatusMessage from '@/components/checkout/StatusMessage';
import { useMyData } from '@/components/orders/useMyData';
import { ADMIN_STATUS_LABEL, orderListQuery, readOrderFilters, STATUSES } from '@/lib/adminOrders';
import { formatPrice } from '@/lib/format';
import { formatDate } from '@/lib/orders';
import type { AdminOrder } from '@/types/order';
import AdminStatusBadge from './AdminStatusBadge';

const BASE = '/admin/orders';
const chip =
  'press btn btn-sm rounded-full border-0 bg-base-200 whitespace-nowrap aria-[current=page]:bg-primary aria-[current=page]:text-primary-content';
const pageButton = 'press btn rounded-full border-base-300 bg-base-200';

export default function AdminOrderList() {
  const router = useRouter();
  const { status, search, page } = readOrderFilters(useSearchParams());
  const { value, reload } = useMyData<AdminOrder[]>(`/orders${orderListQuery({ status, search, page })}`);

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const text = String(new FormData(event.currentTarget).get('search') ?? '').trim();
    // A search looks through every status: you rarely know it when a customer calls.
    router.push(`${BASE}${orderListQuery({ search: text })}`);
  };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Orders</h1>
        <button type="button" onClick={reload} className="press btn btn-sm rounded-full border-base-300 bg-base-200">
          Refresh
        </button>
      </div>

      {/* key: when the URL changes (Back, "Clear"), the box shows what is really being searched. */}
      <form key={search} onSubmit={submit} role="search" className="mb-3 flex gap-2">
        <input name="search" type="search" defaultValue={search} maxLength={50} aria-label="Order number or phone"
          placeholder="Order number or phone" className="input min-w-0 flex-1 rounded-full border-base-300 bg-base-200 text-base sm:max-w-sm" />
        <button type="submit" className="press btn btn-primary rounded-full">
          Search
        </button>
      </form>

      <nav aria-label="Filter by status" className="mb-5 flex flex-wrap gap-2">
        {[undefined, ...STATUSES].map((s) => (
          <Link key={s ?? 'all'} href={`${BASE}${orderListQuery({ status: s, search })}`}
            aria-current={s === status ? 'page' : undefined} className={chip}>
            {s ? ADMIN_STATUS_LABEL[s] : 'All'}
          </Link>
        ))}
      </nav>

      {value === null ? (
        <div className="space-y-3" role="status" aria-label="Loading orders">
          <div className="skeleton h-24 rounded-3xl" />
          <div className="skeleton h-24 rounded-3xl" />
        </div>
      ) : value === 'failed' || value === 'missing' ? (
        <StatusMessage title="We couldn’t load the orders" text="Check your connection and try again.">
          <button type="button" onClick={reload} className="press btn btn-primary rounded-full">
            Try again
          </button>
        </StatusMessage>
      ) : !value.data.length ? (
        <StatusMessage title="No orders found"
          text={search || status || page > 1 ? 'Nothing matches this filter.' : 'Orders customers place will show up here.'}>
          {(search || status || page > 1) && (
            <Link href={BASE} className="press btn btn-primary rounded-full">
              Show all orders
            </Link>
          )}
        </StatusMessage>
      ) : (
        <>
          <p className="mb-3 text-sm text-base-content/70">
            {value.meta?.total} {value.meta?.total === 1 ? 'order' : 'orders'}
          </p>
          <ul className="space-y-3">
            {value.data.map((order) => {
              const count = order.items.reduce((n, item) => n + item.quantity, 0);
              const { fullName, phone, district } = order.deliveryAddress;
              return (
                <li key={order._id}>
                  <Link href={`${BASE}/${order._id}`}
                    className="press flex flex-wrap items-center gap-x-4 gap-y-2 rounded-3xl bg-base-200 p-4 break-words hover:bg-base-300/40 sm:p-5">
                    <div className="min-w-0 flex-1 basis-56">
                      <p className="font-mono font-bold whitespace-nowrap">{order.orderNumber}</p>
                      <p className="text-sm">
                        {fullName} · {phone}
                      </p>
                      <p className="text-sm text-base-content/70">
                        {district} · {formatDate(order.createdAt)} · {count} {count === 1 ? 'item' : 'items'}
                      </p>
                    </div>
                    <div className="flex w-full items-center justify-between gap-2 sm:w-auto sm:flex-col sm:items-end">
                      <AdminStatusBadge status={order.status} />
                      <p className="font-semibold tabular-nums">{formatPrice(order.totalPrice)}</p>
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
          {(value.meta?.totalPages ?? 1) > 1 && (
            <nav aria-label="Pagination" className="mt-8 flex flex-wrap items-center justify-center gap-3">
              {page > 1 && (
                <Link href={`${BASE}${orderListQuery({ status, search, page: page - 1 })}`} className={pageButton}>
                  Newer
                </Link>
              )}
              <span className="text-sm text-base-content/70">
                Page {page} of {value.meta?.totalPages}
              </span>
              {page < (value.meta?.totalPages ?? 1) && (
                <Link href={`${BASE}${orderListQuery({ status, search, page: page + 1 })}`} className={pageButton}>
                  Older
                </Link>
              )}
            </nav>
          )}
        </>
      )}
    </>
  );
}
