// The picture to show for one variant: the one linked to any of its option values, else the main one.
export const variantImage = (product, variant) => {
  const linked = product.options
    .map((option, i) =>
      product.optionImages.find((l) => l.option === option.name && l.value === variant?.values[i]),
    )
    .find(Boolean);
  return linked?.image ?? product.images[0] ?? null;
};
