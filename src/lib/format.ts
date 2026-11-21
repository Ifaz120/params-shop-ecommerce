// Formatting helpers used across pages.

// One place to change the currency later (backend Payment.currency defaults to USD).
const currencyFormatter = new Intl.NumberFormat('en-US', { style: 'currency', currency: 'USD' });

export const formatPrice = (amount: number) => currencyFormatter.format(amount);
