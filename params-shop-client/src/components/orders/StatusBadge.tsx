import { STATUS_BADGE, STATUS_LABEL } from '@/lib/orders';
import type { OrderStatus } from '@/types/order';

export default function StatusBadge({ status }: { status: OrderStatus }) {
  return <span className={`badge ${STATUS_BADGE[status]} h-auto py-1 font-semibold whitespace-nowrap`}>{STATUS_LABEL[status]}</span>;
}
