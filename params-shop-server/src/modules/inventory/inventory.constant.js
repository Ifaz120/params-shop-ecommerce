// all = every variant · low = on sale, at or below the Low Stock threshold · out = on sale, none left
// unsold = on sale with stock, but nobody bought it lately
export const INVENTORY_VIEWS = ['all', 'low', 'out', 'unsold'];
export const SOLD_WINDOW_DAYS = 30;
export const INVENTORY_PAGE_SIZE = 20;
export const MAX_STOCK = 1_000_000; // catches a slip like a phone number typed into the box
