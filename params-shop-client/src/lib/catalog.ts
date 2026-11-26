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
};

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
    price: cheapest?.finalPrice ?? 0,
    was: cheapest && cheapest.finalPrice < cheapest.price ? cheapest.price : null,
    hasRange: product.minPrice !== product.maxPrice,
    soldOut: product.variants.every((v) => v.stock === 0),
  };
};
