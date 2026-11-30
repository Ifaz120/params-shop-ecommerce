import { ADMIN_STATUS_LABEL } from '@/lib/adminOrders';
import type { OrderStatus } from '@/types/order';

export const STATUS_DOT: Record<OrderStatus, string> = {
  pending: 'var(--dot-pending)',
  confirmed: 'var(--dot-confirmed)',
  shipped: 'var(--dot-shipped)',
  delivered: 'var(--dot-delivered)',
  cancelled: 'var(--dot-closed)',
  returned: 'var(--dot-closed)',
};

// A soft pill in the status colour. The word is always there, so colour is never the only clue.
export default function AdminStatusBadge({ status }: { status: OrderStatus }) {
  const colour = STATUS_DOT[status];
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs leading-none font-semibold whitespace-nowrap"
      style={{ backgroundColor: `color-mix(in oklab, ${colour} 16%, transparent)` }}>
      <span aria-hidden="true" className="size-1.5 rounded-full" style={{ backgroundColor: colour }} />
      {ADMIN_STATUS_LABEL[status]}
    </span>
  );
}
