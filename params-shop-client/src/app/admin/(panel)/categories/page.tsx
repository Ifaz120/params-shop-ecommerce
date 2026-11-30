import type { Metadata } from 'next';
import AdminCategories from '@/components/admin/AdminCategories';

export const metadata: Metadata = { title: 'Admin categories' };

// Loads in the browser behind AdminGate (see ../layout.tsx).
export const instant = false;

export default function AdminCategoriesPage() {
  return <AdminCategories />;
}
