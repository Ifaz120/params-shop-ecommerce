// Turns an API Product into the few things a card or the hero needs to show.
import type { Product } from '@/types/product';

export type ArtKind = 'tshirt' | 'panjabi' | 'sneaker' | 'watch' | 'backpack' | 'wallet' | 'bag';

export type Colour = { name: string; hex: string };

export type ProductPreview = {
  id: string;
  slug: string;
  name: string;
  brand?: string;
  image: string | null; // the real photo, once there is one
  art: ArtKind; // placeholder drawing until then
  colours: Colour[];
  fill: string; // drawing colour when the product has no colour option
  price: number;
  was: number | null; // original price when discounted
  hasRange: boolean; // variants differ in price -> "From ৳..."
  soldOut: boolean;
  discount: number | null; // whole percent off the cheapest variant, when it is on sale
  isNew: boolean; // added in the last NEW_FOR_DAYS days
  // The card's quick action: a product with options needs a choice on its page ("View options"); one without has a
  // single variant that can go straight into the cart. null = nothing to add (options, or sold out).
  needsChoice: boolean;
  quickAddVariantId: string | null;
};

// How long a product counts as "New" on its card.
export const NEW_FOR_DAYS = 14;
const DAY_MS = 24 * 60 * 60 * 1000;

export const COLOUR_HEX: Record<string, string> = {
  black: '#232838',
  white: '#ffffff',
  brown: '#8a5a3b',
  blue: '#3d4fb0',
  red: '#b23a48',
  green: '#2f6b5a',
  grey: '#8b90a0',
};

const ART_BY_CATEGORY: Record<string, ArtKind> = {
  't-shirts': 'tshirt',
  clothing: 'tshirt',
  panjabi: 'panjabi',
  shoes: 'sneaker',
  watches: 'watch',
  accessories: 'bag',
};

export const ART_FILL: Record<ArtKind, string> = {
  tshirt: '#3d4fb0',
  panjabi: '#2f6b5a',
  sneaker: '#3d4fb0',
  watch: '#232838',
  backpack: '#4b5a86',
  wallet: '#a5415c',
  bag: '#4b5a86',
};

// Without a category (the cart doesn't send one), the name has to be enough.
const ART_BY_NAME: [RegExp, ArtKind][] = [
  [/backpack/i, 'backpack'],
  [/wallet/i, 'wallet'],
  [/panjabi/i, 'panjabi'],
  [/t-?shirt|polo/i, 'tshirt'],
  [/shoe|sneaker|sandal/i, 'sneaker'],
  [/watch/i, 'watch'],
];

export const artFor = (name: string, categorySlug?: string): ArtKind => {
  if (/backpack/i.test(name)) return 'backpack';
  if (/wallet/i.test(name)) return 'wallet';
  if (categorySlug) return ART_BY_CATEGORY[categorySlug] ?? 'bag';
  return ART_BY_NAME.find(([pattern]) => pattern.test(name))?.[1] ?? 'bag';
};

export const toPreview = (product: Product): ProductPreview => {
  const cheapest = [...product.variants].sort((a, b) => a.finalPrice - b.finalPrice)[0];
  const colourOption = product.options.find((o) => /^colou?r$/i.test(o.name));
  const art = artFor(product.name, product.category.slug);
  const price = cheapest?.finalPrice ?? 0;
  const was = cheapest && cheapest.finalPrice < cheapest.price ? cheapest.price : null;
  const soldOut = product.variants.every((v) => v.stock === 0);
  const single = product.variants.length === 1 ? product.variants[0] : undefined;

  return {
    id: product._id,
    slug: product.slug,
    name: product.name,
    brand: product.brand,
    image: product.images[0] ?? null,
    art,
    // Colour names we can't draw are left out rather than shown as a wrong colour.
    colours: (colourOption?.values ?? []).flatMap((name) => {
      const hex = COLOUR_HEX[name.toLowerCase()];
      return hex ? [{ name, hex }] : [];
    }),
    fill: ART_FILL[art],
    price,
    was,
    hasRange: product.minPrice !== product.maxPrice,
    soldOut,
    discount: was ? Math.round(((was - price) / was) * 100) : null,
    isNew: Date.now() - new Date(product.createdAt).getTime() < NEW_FOR_DAYS * DAY_MS,
    needsChoice: product.options.length > 0,
    quickAddVariantId: product.options.length === 0 && single && single.stock > 0 ? single._id : null,
  };
};
