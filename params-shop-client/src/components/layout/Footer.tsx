import Link from 'next/link';
import { siteConfig } from '@/config/site';

// Note: no `new Date().getFullYear()` here. With cacheComponents on, reading the current time
// during render makes Next treat the component as dynamic; a fixed footer is simpler for now.
export default function Footer() {
  return (
    <footer className="mt-12 border-t border-base-300">
      <div className="footer mx-auto max-w-7xl p-10 sm:footer-horizontal">
        <aside>
          <p className="font-display text-lg font-bold">{siteConfig.name}</p>
          <p className="max-w-xs text-sm text-base-content/70">{siteConfig.description}</p>
        </aside>
        <nav>
          <h6 className="footer-title">Shop</h6>
          {siteConfig.mainNav.map((item) => (
            <Link key={item.href} href={item.href} className="link link-hover">
              {item.label}
            </Link>
          ))}
        </nav>
        <nav>
          <h6 className="footer-title">Account</h6>
          <Link href="/login" className="link link-hover">Login</Link>
          <Link href="/register" className="link link-hover">Register</Link>
          <Link href="/cart" className="link link-hover">Cart</Link>
        </nav>
      </div>
    </footer>
  );
}
