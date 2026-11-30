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
