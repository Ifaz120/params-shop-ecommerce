// Turns the settings record into form text and back. Limits are checked by the server.
import type { AdminSettings, SocialNetwork } from '@/types/settings';

export const SOCIAL: { key: SocialNetwork; name: string }[] = [
  { key: 'facebook', name: 'Facebook' },
  { key: 'instagram', name: 'Instagram' },
  { key: 'youtube', name: 'YouTube' },
  { key: 'tiktok', name: 'TikTok' },
];

// Inputs hold text, so every value is a string while it is being edited.
export const settingsDraft = (s: AdminSettings) => ({
  storeName: s.storeName,
  logo: s.logo ?? '',
  phone: s.contact.phone ?? '',
  email: s.contact.email ?? '',
  address: s.contact.address ?? '',
  facebook: s.socialLinks?.facebook ?? '',
  instagram: s.socialLinks?.instagram ?? '',
  youtube: s.socialLinks?.youtube ?? '',
  tiktok: s.socialLinks?.tiktok ?? '',
  insideDhakaFee: String(s.shipping.insideDhakaFee),
  outsideDhakaFee: String(s.shipping.outsideDhakaFee),
  freeShippingThreshold: String(s.shipping.freeShippingThreshold ?? ''),
  orderNumberPrefix: s.orderNumberPrefix,
  lowStockThreshold: String(s.lowStockThreshold),
});

export type SettingsDraft = ReturnType<typeof settingsDraft>;

// The PATCH body. "" clears an optional field; an empty free-shipping box means "never free".
// Currency is left out on purpose: the shop's pages always show ৳.
export const settingsBody = (d: SettingsDraft) => ({
  storeName: d.storeName.trim(),
  logo: d.logo.trim(),
  contact: { phone: d.phone.trim(), email: d.email.trim(), address: d.address.trim() },
  socialLinks: {
    facebook: d.facebook.trim(),
    instagram: d.instagram.trim(),
    youtube: d.youtube.trim(),
    tiktok: d.tiktok.trim(),
  },
  shipping: {
    insideDhakaFee: Number(d.insideDhakaFee),
    outsideDhakaFee: Number(d.outsideDhakaFee),
    freeShippingThreshold: d.freeShippingThreshold === '' ? null : Number(d.freeShippingThreshold),
  },
  orderNumberPrefix: d.orderNumberPrefix.trim(),
  lowStockThreshold: Number(d.lowStockThreshold),
});
