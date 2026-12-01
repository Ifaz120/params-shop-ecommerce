// GET /inventory (admin only): one row per variant.
export type InventoryView = 'all' | 'low' | 'out' | 'unsold';

export type InventoryRow = {
  productId: string;
  productName: string;
  image: string | null;
  variantId: string;
  title: string; // "M / Black" or "Default"
  sku: string | null;
  price: number;
  stock: number;
  sold: number; // units in the last `soldWindowDays`
  onSale: boolean; // false = the product or this variant is hidden
};

export type Inventory = {
  threshold: number; // Low Stock = this many or fewer
  soldWindowDays: number;
  counts: Record<InventoryView, number>;
  variants: InventoryRow[];
};
