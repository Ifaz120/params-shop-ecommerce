'use client';
// /admin/orders: every order, newest first, 20 per page. Filter by status, search by Order Number or phone.
import Link from 'next/link';
import Image from 'next/image';
import { useRouter, useSearchParams } from 'next/navigation';
import StatusMessage from '@/components/checkout/StatusMessage';
import { useMyData } from '@/components/orders/useMyData';
import { ADMIN_STATUS_LABEL, orderListQuery, readOrderFilters, STATUSES } from '@/lib/adminOrders';
import { formatPrice } from '@/lib/format';
import { formatDate } from '@/lib/orders';
import type { AdminOrder } from '@/types/order';
import AdminHeader, { iconButton } from './AdminHeader';
import AdminStatusBadge from './AdminStatusBadge';
import ExportButton from './ExportButton';
import { chip, chipRow } from './formStyles';
import { ChevronIcon, RefreshIcon } from './icons';
import Pager from './Pager';
import SearchBar from './SearchBar';

const BASE = '/admin/orders';
export default function AdminOrderList() {
  const router = useRouter();
  const { status, search, page } = readOrderFilters(useSearchParams());
  const { value, reload } = useMyData<AdminOrder[]>(`/orders${orderListQuery({ status, search, page })}`);

  return (
    <>
      <AdminHeader title="Orders"
        subtitle={value && typeof value === 'object' && value.meta
          ? `${value.meta.total} ${value.meta.total === 1 ? 'order' : 'orders'}` : ' '}>
        <ExportButton what="orders" />
        <button type="button" onClick={reload} className={iconButton} aria-label="Refresh">
          <RefreshIcon />
        </button>
      </AdminHeader>

      {/* A search looks through every status: you rarely know it when a customer calls. */}
      <SearchBar value={search} label="Order number or phone" maxLength={50}
        onSearch={(text) => router.push(`${BASE}${orderListQuery({ search: text })}`)} />

      {/* One row that scrolls sideways on a phone, instead of stacking up. */}
      <nav aria-label="Filter by status" className={chipRow}>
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
          <ul className="surface divide-y divide-base-300/70 overflow-hidden">
            {value.data.map((order) => {
              const count = order.items.reduce((n, item) => n + item.quantity, 0);
              const { fullName, district } = order.deliveryAddress;
              const image = order.items[0]?.image;
              return (
                <li key={order._id}>
                  <Link href={`${BASE}/${order._id}`}
                    className="flex items-center gap-3 p-3 break-words transition-colors hover:bg-base-300/30 active:bg-base-300/50 sm:p-4">
                    {/* The first item's photo; a "+2" says there are more lines. */}
                    <span className="relative size-14 shrink-0 overflow-hidden rounded-2xl bg-base-300/60">
                      {image && <Image src={image} alt="" fill sizes="56px" unoptimized className="object-cover" />}
                      {order.items.length > 1 && (
                        <span className="absolute right-0 bottom-0 rounded-tl-xl bg-base-200 px-1.5 text-xs font-bold">
                          +{order.items.length - 1}
                        </span>
                      )}
                    </span>
                    <span className="min-w-0 flex-1">
                      <span className="flex items-baseline justify-between gap-2">
                        <span className="truncate font-semibold">{fullName}</span>
                        <span className="font-semibold tabular-nums">{formatPrice(order.totalPrice)}</span>
                      </span>
                      <span className="block text-sm text-base-content/70">
                        <span className="font-mono whitespace-nowrap">{order.orderNumber}</span> · {district} · {count}{' '}
                        {count === 1 ? 'item' : 'items'}
                      </span>
                      <span className="mt-1 flex flex-wrap items-center justify-between gap-x-2 gap-y-1">
                        <AdminStatusBadge status={order.status} />
                        <span className="text-xs text-base-content/60">{formatDate(order.createdAt)}</span>
                      </span>
                    </span>
                    <ChevronIcon className="hidden size-4 text-base-content/40 sm:block" />
                  </Link>
                </li>
              );
            })}
          </ul>
          <Pager page={page} totalPages={value.meta?.totalPages} previous="Newer" next="Older"
            href={(p) => `${BASE}${orderListQuery({ status, search, page: p })}`} />
        </>
      )}
    </>
  );
}
