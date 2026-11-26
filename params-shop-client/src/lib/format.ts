// Formatting helpers used across pages.

// Prices are whole taka (see the backend). en-IN gives the 1,00,000 grouping used in Bangladesh.
export const formatPrice = (amount: number) => `৳${amount.toLocaleString('en-IN')}`;
