// The shop's name, logo and contact details, as saved on /admin/settings. SERVER components only.
import { cacheLife } from 'next/cache';
import { siteConfig } from '@/config/site';
import type { PublicSettings } from '@/types/settings';
import { apiFetch } from './api';
import { SOCIAL } from './adminSettings';

// Only real web addresses become links.
const webLink = (url?: string | null) => (url && /^https?:\/\//i.test(url) ? url : null);

export async function getStore() {
  // Every page needs this, so it is cached: asked again about once a minute, not on every visit.
  'use cache';
  cacheLife('minutes');

  let settings: PublicSettings | null = null;
  try {
    settings = (await apiFetch<PublicSettings>('/settings')).data;
  } catch {
    // API unreachable: the pages must still show, with the built-in name and no contact details.
  }

  return {
    name: settings?.storeName || siteConfig.name,
    logo: webLink(settings?.logo),
    phone: settings?.contact?.phone || null,
    email: settings?.contact?.email || null,
    address: settings?.contact?.address || null,
    social: SOCIAL.flatMap(({ key, name }) => {
      const url = webLink(settings?.socialLinks?.[key]);
      return url ? [{ name, url }] : [];
    }),
  };
}
