import { ADMIN_STATUS_LABEL } from '@/lib/adminOrders';
import { STATUS_BADGE } from '@/lib/orders';
import type { OrderStatus } from '@/types/order';

export default function AdminStatusBadge({ status }: { status: OrderStatus }) {
  return <span className={`badge ${STATUS_BADGE[status]} h-auto py-1 font-semibold whitespace-nowrap`}>{ADMIN_STATUS_LABEL[status]}</span>;
}
