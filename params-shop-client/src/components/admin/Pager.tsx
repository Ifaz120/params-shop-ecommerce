// Previous / next page under an admin list. Shows nothing when there is only one page.
import Link from 'next/link';
import { secondary } from './formStyles';

type Props = { page: number; totalPages?: number; href: (page: number) => string; previous?: string; next?: string };

export default function Pager({ page, totalPages = 1, href, previous = 'Previous', next = 'Next' }: Props) {
  if (totalPages <= 1 && page <= 1) return null;
  return (
    <nav aria-label="Pagination" className="mt-6 flex flex-wrap items-center justify-center gap-3">
      {page > 1 && <Link href={href(page - 1)} className={secondary}>{previous}</Link>}
      <span className="text-sm text-base-content/70">
        Page {page} of {totalPages}
      </span>
      {page < totalPages && <Link href={href(page + 1)} className={secondary}>{next}</Link>}
    </nav>
  );
}
