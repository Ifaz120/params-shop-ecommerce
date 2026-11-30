import type { Metadata } from 'next';
import AdminSettings from '@/components/admin/AdminSettings';

export const metadata: Metadata = { title: 'Store settings' };

// Loads in the browser behind AdminGate (see ../layout.tsx).
export const instant = false;

export default function AdminSettingsPage() {
  return <AdminSettings />;
}
