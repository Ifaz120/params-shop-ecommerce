'use client';
// /admin/customers: everyone who has signed in, newest first. Search by name, email or phone.
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import StatusMessage from '@/components/checkout/StatusMessage';
import { useMyData } from '@/components/orders/useMyData';
import { formatDate } from '@/lib/orders';
import type { AdminUser } from '@/types/user';
import AdminHeader from './AdminHeader';
import Avatar from './Avatar';
import ExportButton from './ExportButton';
import { chip, chipRow, list, listRow, primary } from './formStyles';
import { ChevronIcon } from './icons';
import Pager from './Pager';
import Pill from './Pill';
import SearchBar from './SearchBar';

const BASE = '/admin/customers';
const listHref = ({ search = '', blocked = false, page = 1 }) => {
  const params = new URLSearchParams();
  if (search) params.set('search', search);
  if (blocked) params.set('blocked', 'true');
  if (page > 1) params.set('page', String(page));
  const query = params.toString();
  return query ? `${BASE}?${query}` : BASE;
};

export default function AdminCustomerList() {
  const router = useRouter();
  const params = useSearchParams();
  const search = (params.get('search') ?? '').trim().slice(0, 100);
  const blocked = params.get('blocked') === 'true';
  const raw = params.get('page') ?? '';
  const page = /^\d{1,6}$/.test(raw) && Number(raw) > 0 ? Number(raw) : 1;
  const query = new URLSearchParams({
    role: 'customer', page: String(page), limit: '20',
    ...(search && { search }),
    ...(blocked && { blocked: 'true' }),
  });
  const { value, reload } = useMyData<AdminUser[]>(`/users?${query}`);

  return (
    <>
      <AdminHeader title="Customers"
        subtitle={value && typeof value === 'object' && value.meta
          ? `${value.meta.total} ${value.meta.total === 1 ? 'customer' : 'customers'}` : ' '}>
        <ExportButton what="customers" />
      </AdminHeader>
      <SearchBar value={search} label="Name, email or phone"
        onSearch={(text) => router.push(listHref({ search: text }))} />
      <nav aria-label="Filter customers" className={chipRow}>
        <Link href={listHref({ search })} aria-current={blocked ? undefined : 'page'} className={chip}>
          All
        </Link>
        <Link href={listHref({ search, blocked: true })} aria-current={blocked ? 'page' : undefined} className={chip}>
          Blocked
        </Link>
      </nav>

      {value === null ? (
        <div className="space-y-3" role="status" aria-label="Loading customers">
          <div className="skeleton h-24 rounded-3xl" />
          <div className="skeleton h-24 rounded-3xl" />
        </div>
      ) : value === 'failed' || value === 'missing' ? (
        <StatusMessage title="We couldn’t load the customers" text="Check your connection and try again.">
          <button type="button" onClick={reload} className={primary}>
            Try again
          </button>
        </StatusMessage>
      ) : !value.data.length ? (
        <StatusMessage title="No customers found"
          text={search || blocked || page > 1 ? 'Nothing matches this filter.' : 'People who sign in will show up here.'}>
          {(search || blocked || page > 1) && (
            <Link href={BASE} className={primary}>
              Show all customers
            </Link>
          )}
        </StatusMessage>
      ) : (
        <>
          <ul className={list}>
            {value.data.map((user) => (
              <li key={user._id}>
                <Link href={`${BASE}/${user._id}`} className={listRow}>
                  <Avatar name={user.name} />
                  <span className="min-w-0 flex-1">
                    <span className="flex flex-wrap items-center gap-2 font-semibold">
                      {user.name}
                      {user.isBlocked && <Pill tone="bad">Blocked</Pill>}
                    </span>
                    <span className="block text-sm break-all text-base-content/70">{user.email}</span>
                    <span className="block text-xs text-base-content/60">
                      {user.phone && `${user.phone} · `}Joined {formatDate(user.createdAt)}
                    </span>
                  </span>
                  <ChevronIcon className="size-4 text-base-content/40" />
                </Link>
              </li>
            ))}
          </ul>
          <Pager page={page} totalPages={value.meta?.totalPages} previous="Newer" next="Older"
            href={(p) => listHref({ search, blocked, page: p })} />
        </>
      )}
    </>
  );
}
