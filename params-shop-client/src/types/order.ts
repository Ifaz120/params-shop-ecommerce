// Mirrors the server's order and delivery address. Only the parts used so far.
export type DeliveryAddress = {
  fullName: string;
  phone: string;
  district: string;
  area: string;
  addressLine: string;
  note?: string | null;
};

export type SavedAddress = DeliveryAddress & { _id: string; isDefault: boolean };

export type OrderStatus = 'pending' | 'confirmed' | 'shipped' | 'delivered' | 'cancelled' | 'returned';

export type OrderItem = {
  product: string;
  variant: string;
  name: string;
  variantTitle: string; // "M / Black" or "Default"
  sku: string | null;
  image: string | null;
  price: number; // what was paid per unit
  quantity: number;
};

export type Order = {
  _id: string;
  orderNumber: string;
  items: OrderItem[];
  deliveryAddress: DeliveryAddress;
  itemsPrice: number;
  shippingPrice: number;
  totalPrice: number;
  status: OrderStatus;
  statusHistory: { status: OrderStatus; note: string | null; at: string }[];
  shipment: { courier: string | null; trackingNumber: string | null };
  paymentMethod: 'cod' | 'online';
  paymentStatus: 'unpaid' | 'paid' | 'failed' | 'refunded';
  paidAt?: string | null;
  createdAt: string;
};

// The part of the public Store Settings checkout needs.
export type StoreSettings = {
  shipping: { insideDhakaFee: number; outsideDhakaFee: number; freeShippingThreshold: number | null };
};

// What admins get on top (GET /orders and /orders/<id>). The list doesn't populate changedBy.
export type AdminOrder = Omit<Order, 'statusHistory'> & {
  user: { _id: string; name: string; email: string; phone?: string | null } | null;
  shippingZone: 'inside_dhaka' | 'outside_dhaka';
  statusHistory: (Order['statusHistory'][number] & { changedBy?: { name: string; role: string } | string | null })[];
};

// One payment attempt of an online order, as the admin sees it (GET /payments/orders/<id>). The newest comes first.
export type AdminPayment = {
  _id: string;
  amount: number;
  currency: string;
  provider: string;
  transactionId: string;
  status: 'pending' | 'succeeded' | 'failed' | 'refunded';
  riskLevel: string | null; // SSLCommerz: '1' = flagged risky
  paymentMethod: string | null; // e.g. "VISA-Dutch Bangla"
  refund: {
    status: 'requesting' | 'processing' | 'refunded' | 'failed';
    amount: number | null;
    reason: string | null;
    requestedAt: string | null;
    completedAt: string | null;
    error: string | null;
  } | null;
  createdAt: string;
  updatedAt: string;
};
