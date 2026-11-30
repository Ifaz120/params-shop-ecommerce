import type { Metadata } from 'next';
import AdminOverview from '@/components/admin/AdminOverview';

export const metadata: Metadata = { title: 'Admin overview' };

// Loads in the browser behind AdminGate, so it can't be instant: skip Next.js's dev-only check (see layout.tsx).
export const instant = false;

export default function AdminOverviewPage() {
  return <AdminOverview />;
}
