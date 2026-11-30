// Upper limit per cart line (one variant), even when stock is higher (stops typos like 1000 and bulk-buying).
export const MAX_QUANTITY_PER_ITEM = 20;

// Product fields the cart needs to show each line (variants included, to find the line's variant).
export const CART_PRODUCT_FIELDS = 'name slug images optionImages options isActive category variants';

// Why a cart line can't be bought right now. null = the line is fine.
export const CART_ISSUE = {
  unavailable: 'unavailable', // product/category hidden, or the variant was deactivated or deleted
  outOfStock: 'out_of_stock',
  insufficientStock: 'insufficient_stock', // some stock, but less than the quantity in the cart
};
