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
