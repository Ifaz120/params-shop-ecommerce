// How orders are shown to and handled by admins. Plain values and functions, no React.
import type { OrderStatus } from '../types/order';

// Admins see the shop's own words, not the friendlier customer labels.
export const ADMIN_STATUS_LABEL: Record<OrderStatus, string> = {
  pending: 'Pending',
  confirmed: 'Confirmed',
  shipped: 'Shipped',
  delivered: 'Delivered',
  cancelled: 'Cancelled',
  returned: 'Returned',
};

type Action = { to: OrderStatus; label: string; danger?: boolean };

// The buttons offered in each status. A copy of the server's ORDER_STATUS_TRANSITIONS
// (order.constant.js): keep in step. The server still refuses anything else.
export const NEXT_ACTIONS: Record<OrderStatus, Action[]> = {
  pending: [
    { to: 'confirmed', label: 'Confirm order' },
    { to: 'cancelled', label: 'Cancel order', danger: true },
  ],
  confirmed: [
    { to: 'shipped', label: 'Mark as shipped' },
    { to: 'cancelled', label: 'Cancel order', danger: true },
  ],
  shipped: [
    { to: 'delivered', label: 'Mark as delivered' },
    { to: 'returned', label: 'Mark as returned', danger: true },
  ],
  delivered: [],
  cancelled: [],
  returned: [],
};

// Same list as the server's SHIPMENT_EDITABLE_STATUSES.
export const canEditShipment = (status: OrderStatus) => status !== 'pending' && status !== 'cancelled';

export const STATUSES = Object.keys(ADMIN_STATUS_LABEL) as OrderStatus[];

// The URL of the list is its only filter state: /admin/orders?status=pending&search=01712&page=2
export const readOrderFilters = (params: { get(name: string): string | null }) => {
  const status = STATUSES.find((s) => s === params.get('status'));
  const search = (params.get('search') ?? '').trim().slice(0, 50);
  const raw = params.get('page') ?? '';
  const page = /^\d{1,6}$/.test(raw) && Number(raw) > 0 ? Number(raw) : 1;
  return { status, search, page };
};

export const orderListQuery = ({ status, search, page }: { status?: OrderStatus; search?: string; page?: number }) => {
  const params = new URLSearchParams();
  if (status) params.set('status', status);
  if (search) params.set('search', search);
  if (page && page > 1) params.set('page', String(page));
  const query = params.toString();
  return query ? `?${query}` : '';
};
