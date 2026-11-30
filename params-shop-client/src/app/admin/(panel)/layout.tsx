// Every admin page except /admin/login. "(panel)" is a route group: the brackets keep it out of the URL,
// so this layout wraps /admin (and later /admin/orders, ...) while /admin/login stays open to everyone.
import AdminGate from '@/components/admin/AdminGate';
import AdminNav from '@/components/admin/AdminNav';

// AdminGate renders the page only once we know you're an admin. Next.js (cacheComponents) then can't
// check the page for "instant navigation", so EVERY admin page.tsx must export `instant = false`.

export default function AdminPanelLayout({ children }: LayoutProps<'/admin'>) {
  return (
    <AdminGate>
      <AdminNav />
      {children}
    </AdminGate>
  );
}
