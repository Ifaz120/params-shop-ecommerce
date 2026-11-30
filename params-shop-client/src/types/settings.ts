// The whole Store Settings record, as admins get it from GET /settings/admin.
export type SocialNetwork = 'facebook' | 'instagram' | 'youtube' | 'tiktok';

export type AdminSettings = {
  storeName: string;
  logo: string | null;
  contact: { phone: string | null; email: string | null; address: string | null };
  socialLinks: Record<SocialNetwork, string | null>;
  shipping: { insideDhakaFee: number; outsideDhakaFee: number; freeShippingThreshold: number | null };
  orderNumberPrefix: string;
  lowStockThreshold: number;
  updatedAt: string;
};

// What anyone gets from GET /settings.
export type PublicSettings = Omit<AdminSettings, 'lowStockThreshold'>;
