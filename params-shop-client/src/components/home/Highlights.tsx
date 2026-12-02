// A row of four reasons to shop here. Only says what the shop really does.
import Reveal from '@/components/ui/Reveal';

const ITEMS = [
  { title: 'Cash on delivery', text: 'Pay the courier when your order arrives.', icon: 'M3 7h18v10H3zM12 12m-2.5 0a2.5 2.5 0 105 0 2.5 2.5 0 10-5 0M6 10v4M18 10v4' },
  { title: 'Pay online', text: 'bKash, Nagad and cards, through SSLCommerz.', icon: 'M3 6h18v12H3zM3 10h18M7 15h3' },
  { title: 'All over Bangladesh', text: 'We deliver inside and outside Dhaka.', icon: 'M12 21s7-6.2 7-12a7 7 0 10-14 0c0 5.8 7 12 7 12zM12 11.5a2.5 2.5 0 100-5 2.5 2.5 0 000 5z' },
  { title: 'Your size, your colour', text: 'Choose the exact one before you order.', icon: 'M9 3L4 6l2 4 2-1v11h8V9l2 1 2-4-5-3a3 3 0 01-6 0z' },
];

export default function Highlights() {
  return (
    <ul className="grid grid-cols-1 gap-3 sm:grid-cols-2 lg:grid-cols-4">
      {ITEMS.map((item, i) => (
        <Reveal as="li" key={item.title} from={i < 2 ? 'left' : 'right'} distance="70vw" delay={i < 2 ? i * 120 : (3 - i) * 120}
          className="flex items-start gap-3 rounded-3xl bg-base-200 p-4 sm:p-5">
          <span className="grid size-11 shrink-0 place-items-center rounded-2xl bg-primary/10 text-primary">
            <svg viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round"
              strokeLinejoin="round" aria-hidden="true">
              <path d={item.icon} />
            </svg>
          </span>
          <span className="min-w-0">
            <span className="block font-semibold">{item.title}</span>
            <span className="block text-sm text-base-content/70">{item.text}</span>
          </span>
        </Reveal>
      ))}
    </ul>
  );
}
