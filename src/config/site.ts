// Site-wide settings in one place, so the name or menu can change without hunting through components.
export const siteConfig = {
  name: 'Params Shop',
  description: 'Shop the best products, delivered to your door.',
  mainNav: [
    { label: 'Home', href: '/' },
    { label: 'Shop', href: '/products' },
  ],
} as const;
