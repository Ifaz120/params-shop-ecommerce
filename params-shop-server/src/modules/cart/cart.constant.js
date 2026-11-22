// Upper limit per product line, even when stock is higher (stops typos like 1000 and bulk-buying).
export const MAX_QUANTITY_PER_ITEM = 20;

// Product fields the cart needs to show each line.
export const CART_PRODUCT_FIELDS = 'name slug images price discountPrice finalPrice stock isActive category';
