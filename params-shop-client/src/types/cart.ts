// Mirrors buildCartView() in the server's cart.service.js. Every cart endpoint returns this shape.
export type CartIssue = 'unavailable' | 'out_of_stock' | 'insufficient_stock';

export type CartLine = {
  product: { _id: string; name: string; slug: string; image: string | null };
  variant: {
    _id: string;
    title: string; // "M / Black" or "Default"
    values: string[];
    sku: string | null;
    price: number;
    discountPrice: number | null;
    finalPrice: number;
    stock: number;
  } | null; // null = the variant was deleted
  variantId: string; // always there, so a deleted line can still be removed
  quantity: number;
  lineTotal: number;
  issue: CartIssue | null;
};

export type Cart = {
  items: CartLine[];
  summary: {
    itemCount: number; // number of lines
    totalQuantity: number; // only lines without issues
    subtotal: number; // only lines without issues, before delivery
    hasIssues: boolean;
  };
};
