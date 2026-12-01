// Line icons for the admin dashboard, in the same style as components/icons.
import type { ReactNode, SVGProps } from 'react';

const icon = (paths: ReactNode) => {
  const Icon = ({ className = 'size-5', ...props }: SVGProps<SVGSVGElement>) => (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round"
      strokeLinejoin="round" aria-hidden="true" className={`shrink-0 ${className}`} {...props}>
      {paths}
    </svg>
  );
  return Icon;
};

export const OverviewIcon = icon(
  <>
    <rect x="3" y="3" width="8" height="10" rx="2" />
    <rect x="13" y="3" width="8" height="6" rx="2" />
    <rect x="13" y="11" width="8" height="10" rx="2" />
    <rect x="3" y="15" width="8" height="6" rx="2" />
  </>,
);
export const OrdersIcon = icon(
  <>
    <path d="M6 3h12v18l-3-2-3 2-3-2-3 2Z" />
    <path d="M9 8h6M9 12h6" />
  </>,
);
export const ProductsIcon = icon(
  <>
    <path d="M12 3 4 7v10l8 4 8-4V7Z" />
    <path d="m4 7 8 4 8-4M12 11v10" />
  </>,
);
export const CategoriesIcon = icon(
  <>
    <circle cx="7" cy="7" r="3.5" />
    <rect x="13.5" y="3.5" width="7" height="7" rx="1.5" />
    <rect x="3.5" y="13.5" width="7" height="7" rx="1.5" />
    <path d="m17 13 4 7.5h-8Z" />
  </>,
);
export const CustomersIcon = icon(
  <>
    <circle cx="9" cy="8" r="3.5" />
    <path d="M3 20c0-3.5 2.7-6 6-6s6 2.5 6 6M16 5a3.5 3.5 0 0 1 0 6.5M18 14.5c2 .9 3 2.9 3 5.5" />
  </>,
);
export const SettingsIcon = icon(
  <>
    <path d="M4 7h10M18 7h2M4 17h2M10 17h10" />
    <circle cx="16" cy="7" r="2" />
    <circle cx="8" cy="17" r="2" />
  </>,
);
export const MoreIcon = icon(<path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth={3.2} />);
export const ShopIcon = icon(<path d="M4 10v10h16V10M3 10l2-6h14l2 6a3 3 0 0 1-6 0 3 3 0 0 1-6 0 3 3 0 0 1-6 0ZM10 20v-5h4v5" />);
export const PlusIcon = icon(<path d="M12 5v14M5 12h14" strokeWidth={2.4} />);
export const PhoneIcon = icon(
  <path d="M5 4h4l2 5-2.5 1.5a11 11 0 0 0 5 5L15 13l5 2v4a2 2 0 0 1-2 2A15 15 0 0 1 3 6a2 2 0 0 1 2-2Z" />,
);
export const RefreshIcon = icon(<path d="M20 11a8 8 0 1 0-2.3 6M20 4v7h-7" />);
export const SearchIcon = icon(
  <>
    <circle cx="11" cy="11" r="6.5" />
    <path d="m16 16 4 4" />
  </>,
);
export const ChevronIcon = icon(<path d="m9 5 7 7-7 7" />);
export const BackIcon = icon(<path d="m15 5-7 7 7 7" />);
export const CheckIcon = icon(<path d="m5 12.5 4.5 4.5L19 7.5" strokeWidth={2.6} />);
export const DownloadIcon = icon(<path d="M12 3v12m-5-5 5 5 5-5M5 21h14" />);
export const InventoryIcon = icon(
  <>
    <rect x="3" y="13" width="8" height="8" rx="1.5" />
    <rect x="13" y="13" width="8" height="8" rx="1.5" />
    <rect x="8" y="3" width="8" height="8" rx="1.5" />
  </>,
);
