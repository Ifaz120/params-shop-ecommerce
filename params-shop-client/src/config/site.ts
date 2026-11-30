// Fixed text and the menu. The shop's name is edited on /admin/settings (see lib/store.ts);
// `name` here is only used when the API can't be reached.
export const siteConfig = {
  name: 'Params Shop',
  description: 'Shop the best products, delivered to your door.',
  mainNav: [
    { label: 'Home', href: '/' },
    { label: 'Shop', href: '/products' },
  ],
} as const;
