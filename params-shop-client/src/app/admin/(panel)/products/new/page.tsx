import type { Metadata } from 'next';
import NewProduct from '@/components/admin/NewProduct';

export const metadata: Metadata = { title: 'New product' };

// Loads in the browser behind AdminGate (see ../../layout.tsx).
export const instant = false;

export default function NewProductPage() {
  return <NewProduct />;
}
