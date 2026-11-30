// Choosing a variant from option buttons. Plain functions, no React.
// Reminder: options [Size, Colour] + variant.values ['M', 'Black'] means Size = M, Colour = Black.
import type { Product, ProductVariant } from '../types/product';

// The server's limit for one cart line (MAX_QUANTITY_PER_ITEM).
export const MAX_PER_ITEM = 20;

// What to show first: the one asked for in the URL, else the first that can be bought.
export const startingVariant = (variants: ProductVariant[], wantedId?: string) =>
  variants.find((v) => v._id === wantedId) ?? variants.find((v) => v.stock > 0) ?? variants[0];

// The variant you get by changing ONE option of the current one. If that exact combination
// does not exist, the closest one that has the clicked value (preferring ones in stock).
export const changeOption = (variants: ProductVariant[], current: ProductVariant, option: number, value: string) => {
  const score = (v: ProductVariant) =>
    v.values.filter((x, i) => i !== option && x === current.values[i]).length * 2 + (v.stock > 0 ? 1 : 0);
  return variants.filter((v) => v.values[option] === value).sort((a, b) => score(b) - score(a))[0] ?? current;
};

// Can this value be bought together with the other values chosen now? (Otherwise it is struck through.)
export const isInStock = (variants: ProductVariant[], current: ProductVariant, option: number, value: string) =>
  variants.some((v) => v.stock > 0 && v.values.every((x, i) => x === (i === option ? value : current.values[i])));

// Where in product.images the picture for this variant is. null = no picture linked to its choices.
export const linkedPhoto = ({ options, images, optionImages = [] }: Product, variant: ProductVariant) => {
  for (const [i, option] of options.entries()) {
    const link = optionImages.find((l) => l.option === option.name && l.value === variant.values[i]);
    if (link && images.includes(link.image)) return images.indexOf(link.image);
  }
  return null;
};
