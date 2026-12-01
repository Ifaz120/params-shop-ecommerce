// Every admin page except /admin/login. "(panel)" is a route group: the brackets keep it out of the URL,
// so this layout wraps /admin (and later /admin/orders, ...) while /admin/login stays open to everyone.
import AdminGate from '@/components/admin/AdminGate';
import AdminNav from '@/components/admin/AdminNav';

// AdminGate renders the page only once we know you're an admin. Next.js (cacheComponents) then can't
// check the page for "instant navigation", so EVERY admin page.tsx must export `instant = false`.

export default function AdminPanelLayout({ children }: LayoutProps<'/admin'>) {
  return (
    <AdminGate>
      {/* Sidebar beside the page on wide screens; on phones room is left under the page for the tab bar. */}
      <div className="grid grid-cols-[minmax(0,1fr)] gap-8 pb-[calc(4rem+env(safe-area-inset-bottom))] lg:grid-cols-[13rem_minmax(0,1fr)] lg:pb-0 print:block print:pb-0">
        <AdminNav />
        <div className="min-w-0">{children}</div>
      </div>
    </AdminGate>
  );
}
