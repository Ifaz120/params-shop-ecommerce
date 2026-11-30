// Where an order is on its way: Pending → Confirmed → Shipped → Delivered.
// Cancelled and returned orders left that road, so they show only their badge (in the header).
import { ADMIN_STATUS_LABEL } from '@/lib/adminOrders';
import { ORDER_STEPS } from '@/lib/orders';
import type { OrderStatus } from '@/types/order';
import { CheckIcon } from './icons';

export default function OrderProgress({ status }: { status: OrderStatus }) {
  const at = ORDER_STEPS.indexOf(status);
  if (at < 0) return null;
  return (
    <ol aria-label="Order progress" className="surface mb-4 grid grid-cols-4 px-1 py-3">
      {ORDER_STEPS.map((step, i) => (
        <li key={step} aria-current={i === at ? 'step' : undefined} className="relative flex flex-col items-center gap-1.5">
          {i > 0 && (
            <span aria-hidden="true" className={`absolute top-3 right-1/2 h-0.5 w-full ${i <= at ? 'bg-primary' : 'bg-base-300'}`} />
          )}
          <span aria-hidden="true" className={`relative z-10 flex size-6 items-center justify-center rounded-full border-2 ${
            i <= at ? 'border-primary bg-primary text-primary-content' : 'border-base-300 bg-base-200'}`}>
            {i <= at && <CheckIcon className="size-3.5" />}
          </span>
          <span className={`text-center text-[0.7rem] font-semibold sm:text-xs ${i <= at ? '' : 'text-base-content/50'}`}>
            {ADMIN_STATUS_LABEL[step]}
          </span>
        </li>
      ))}
    </ol>
  );
}
