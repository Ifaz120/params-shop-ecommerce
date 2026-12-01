import type { OrderStatus } from './order';

// GET /dashboard/overview (admin only).
export type AwaitingOrder = {
  _id: string;
  orderNumber: string;
  customerName: string;
  phone: string;
  district: string;
  itemCount: number;
  totalPrice: number;
  createdAt: string;
};

export type LowStockVariant = {
  productId: string;
  productName: string;
  slug: string;
  variantId: string;
  title: string; // "M / Black" or "Default"
  sku: string | null;
  stock: number;
};

export type DashboardOverview = {
  generatedAt: string; // when the server worked these numbers out
  currency: { code: string; symbol: string };
  today: { orders: number; revenue: number }; // since midnight in Dhaka, cancelled/returned left out
  awaitingConfirmation: { count: number; orders: AwaitingOrder[] }; // the 5 oldest pending orders
  lowStock: { threshold: number; count: number; variants: LowStockVariant[] }; // the 10 emptiest
};

// GET /dashboard/analytics?days=7|30|90 (admin only). A "sale" is an order that isn't cancelled or returned.
export type SalesTotals = { orders: number; revenue: number; units: number; averageOrderValue: number };

export type SalesDay = { date: string; orders: number; revenue: number }; // date = "YYYY-MM-DD" (Dhaka)

export type DashboardAnalytics = {
  generatedAt: string;
  currency: { code: string; symbol: string };
  period: { days: number; from: string; to: string };
  totals: SalesTotals;
  previous: SalesTotals; // the period just before, same length
  series: SalesDay[]; // one per day, oldest first
  status: { placed: number; counts: Record<OrderStatus, number>; cancelRate: number; returnRate: number };
  topProducts: { productId: string; name: string; quantity: number; revenue: number }[];
  categories: { categoryId: string | null; name: string; quantity: number; revenue: number }[];
  districts: { district: string; orders: number; revenue: number }[];
  customers: {
    buyers: number;
    newBuyers: number;
    returningBuyers: number;
    top: { userId: string; name: string; orders: number; spent: number }[];
  };
};
