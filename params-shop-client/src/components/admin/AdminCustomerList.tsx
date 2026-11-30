'use client';
// /admin/customers: everyone who has signed in, newest first. Search by name, email or phone.
import Link from 'next/link';
import { useRouter, useSearchParams } from 'next/navigation';
import StatusMessage from '@/components/checkout/StatusMessage';
import { useMyData } from '@/components/orders/useMyData';
import { formatDate } from '@/lib/orders';
import type { AdminUser } from '@/types/user';
import { primary, small } from './formStyles';

const BASE = '/admin/customers';
const chip =
  'press btn btn-sm rounded-full border-0 bg-base-200 aria-[current=page]:bg-primary aria-[current=page]:text-primary-content';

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

  const submit = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    router.push(listHref({ search: String(new FormData(event.currentTarget).get('search') ?? '').trim() }));
  };

  return (
    <>
      <h1 className="mb-4 font-display text-3xl font-bold tracking-tight sm:text-4xl">Customers</h1>
      <form key={search} onSubmit={submit} role="search" className="mb-3 flex gap-2">
        <input name="search" type="search" defaultValue={search} maxLength={100} aria-label="Name, email or phone"
          placeholder="Name, email or phone" className="input min-w-0 flex-1 rounded-full border-base-300 bg-base-200 text-base sm:max-w-sm" />
        <button type="submit" className={primary}>
          Search
        </button>
      </form>
      <nav aria-label="Filter customers" className="mb-5 flex gap-2">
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
          <p className="mb-3 text-sm text-base-content/70">
            {value.meta?.total} {value.meta?.total === 1 ? 'customer' : 'customers'}
          </p>
          <ul className="space-y-3">
            {value.data.map((user) => (
              <li key={user._id}>
                <Link href={`${BASE}/${user._id}`}
                  className="press flex flex-wrap items-center gap-x-4 gap-y-2 rounded-3xl bg-base-200 p-4 break-words hover:bg-base-300/40">
                  <div className="min-w-0 flex-1 basis-56">
                    <p className="font-semibold">{user.name}</p>
                    <p className="text-sm break-all">{user.email}</p>
                    <p className="text-sm text-base-content/70">
                      {user.phone && `${user.phone} · `}Joined {formatDate(user.createdAt)}
                    </p>
                  </div>
                  {user.isBlocked && <span className="badge badge-error h-auto py-1 font-semibold">Blocked</span>}
                </Link>
              </li>
            ))}
          </ul>
          {(value.meta?.totalPages ?? 1) > 1 && (
            <nav aria-label="Pagination" className="mt-8 flex flex-wrap items-center justify-center gap-3">
              {page > 1 && (
                <Link href={listHref({ search, blocked, page: page - 1 })} className={small}>
                  Newer
                </Link>
              )}
              <span className="text-sm text-base-content/70">
                Page {page} of {value.meta?.totalPages}
              </span>
              {page < (value.meta?.totalPages ?? 1) && (
                <Link href={listHref({ search, blocked, page: page + 1 })} className={small}>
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
