// Turning what the admin types into what the product API expects. Plain functions, no React.
import type { OptionImage, Product, ProductOption, ProductVariant } from '../types/product';
import { ApiError } from './api';

// Same limits as the server's product.constant.js (keep in step).
export const MAX_OPTIONS = 3;
export const MAX_VARIANTS = 100;
export const MAX_IMAGES = 10;

// "S, M, L" -> ['S', 'M', 'L']. Also used for tags.
export const splitList = (text: string) => [...new Set(text.split(',').map((v) => v.trim()).filter(Boolean))];

// ---------- Options -> variant rows ----------

export type OptionDraft = { name: string; values: string }; // values as typed: "S, M, L"
export type VariantDraft = { sku: string; price: string; discountPrice: string; stock: string };

export const emptyVariant: VariantDraft = { sku: '', price: '', discountPrice: '', stock: '0' };

// Options with neither a name nor a value are ignored.
export const readOptions = (drafts: OptionDraft[]): ProductOption[] =>
  drafts.map((d) => ({ name: d.name.trim(), values: splitList(d.values) })).filter((o) => o.name || o.values.length);

// Every combination of the values. No options = one "default" combination: [[]].
export const combinations = (options: ProductOption[]) =>
  options.reduce<string[][]>(
    (rows, option) => (option.values.length ? rows.flatMap((row) => option.values.map((v) => [...row, v])) : rows),
    [[]],
  );

export const comboKey = (values: string[]) => values.join('\u0000');
export const comboTitle = (values: string[]) => (values.length ? values.join(' / ') : 'Default');

export const variantBody = (values: string[], draft: VariantDraft) => ({
  values,
  sku: draft.sku.trim() || null,
  price: Number(draft.price),
  discountPrice: draft.discountPrice === '' ? null : Number(draft.discountPrice),
  stock: Number(draft.stock),
});

// ---------- Editing one saved variant ----------

export const draftOf = (v: ProductVariant): VariantDraft => ({
  sku: v.sku ?? '',
  price: String(v.price),
  discountPrice: v.discountPrice === null ? '' : String(v.discountPrice),
  stock: String(v.stock),
});

// ONLY what the admin changed. A customer may buy while this page is open: sending the old stock
// number along with a new price would put sold items back on sale.
export const variantChanges = (saved: ProductVariant, draft: VariantDraft) => {
  const before = draftOf(saved);
  const next = variantBody(saved.values, draft);
  const changes: Partial<ReturnType<typeof variantBody>> & { expectedStock?: number } = {};
  if (draft.sku.trim() !== before.sku) changes.sku = next.sku;
  if (draft.price !== before.price) changes.price = next.price;
  if (draft.discountPrice !== before.discountPrice) changes.discountPrice = next.discountPrice;
  if (draft.stock !== before.stock) {
    changes.stock = next.stock;
    changes.expectedStock = saved.stock; // the server refuses if a sale changed it meanwhile
  }
  return changes;
};

// ---------- Product details ----------

export type DetailsDraft = {
  name: string;
  description: string;
  category: string;
  brand: string;
  tags: string;
  images: string; // one link per line
  optionImages: OptionImage[];
  isFeatured: boolean;
  isActive: boolean;
};

export const emptyDetails: DetailsDraft = {
  name: '', description: '', category: '', brand: '', tags: '', images: '', optionImages: [], isFeatured: false, isActive: true,
};

export const detailsOf = (p: Product): DetailsDraft => ({
  name: p.name,
  description: p.description,
  category: p.category?._id ?? '',
  brand: p.brand ?? '',
  tags: p.tags.join(', '),
  images: p.images.join('\n'),
  optionImages: p.optionImages ?? [],
  isFeatured: p.isFeatured,
  isActive: p.isActive,
});

export const imageLinks = (text: string) => text.split('\n').map((line) => line.trim()).filter(Boolean);

export const detailsBody = (d: DetailsDraft) => ({
  name: d.name.trim(),
  description: d.description.trim(),
  category: d.category,
  brand: d.brand.trim(),
  tags: splitList(d.tags),
  images: imageLinks(d.images),
  // A picture removed from the form takes its link with it.
  optionImages: d.optionImages.filter((link) => imageLinks(d.images).includes(link.image)),
  isFeatured: d.isFeatured,
  isActive: d.isActive,
});

// ---------- Errors ----------

// The server's reason in one line. "body.variants.2.price" becomes "Variant 3: ...".
export const problemText = (error: unknown) => {
  if (!(error instanceof ApiError) || error.status === 0 || error.status >= 500) {
    return 'Cannot reach the server. Reload to see what was saved before trying again.';
  }
  const source = error.errorSources[0];
  if (!source) return error.message;
  const path = String(source.path);
  const row = /variants\.(\d+)/.exec(path)?.[1];
  if (row !== undefined) return `Variant ${Number(row) + 1}: ${source.message}`;
  const field = path.split('.').pop();
  return field && !['body', 'variants', 'options', ''].includes(field) ? `${field}: ${source.message}` : source.message;
};
