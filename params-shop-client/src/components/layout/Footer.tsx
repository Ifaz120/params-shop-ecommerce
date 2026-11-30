import Link from 'next/link';
import { siteConfig } from '@/config/site';
import { getStore } from '@/lib/store';
import StoreMark from './StoreMark';

// Note: no `new Date().getFullYear()` here. With cacheComponents on, reading the current time
// during render makes Next treat the component as dynamic; a fixed footer is simpler for now.
export default async function Footer() {
  const store = await getStore();
  const hasContact = store.phone || store.email || store.address;

  return (
    <footer className="mt-12 border-t border-base-300">
      <div className="footer mx-auto max-w-7xl p-10 break-words sm:footer-horizontal">
        <aside className="min-w-0">
          {/* Unlike the header, a long name wraps here instead of being cut off. */}
          <div className="max-w-xs font-display text-lg font-bold wrap-anywhere">
            {store.logo ? <StoreMark name={store.name} logo={store.logo} /> : store.name}
          </div>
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
          <Link href="/login" className="link link-hover">Sign in</Link>
          <Link href="/cart" className="link link-hover">Cart</Link>
        </nav>
        {/* Each block appears only when something was saved for it. */}
        {hasContact && (
          <address className="min-w-0 not-italic wrap-anywhere">
            <h6 className="footer-title">Contact</h6>
            {store.phone && (
              <a href={`tel:${store.phone.replace(/[ -]/g, '')}`} className="link link-hover">{store.phone}</a>
            )}
            {store.email && <a href={`mailto:${store.email}`} className="link link-hover">{store.email}</a>}
            {store.address && <p className="max-w-xs">{store.address}</p>}
          </address>
        )}
        {store.social.length > 0 && (
          <nav>
            <h6 className="footer-title">Follow us</h6>
            {store.social.map(({ name, url }) => (
              <a key={name} href={url} target="_blank" rel="noopener noreferrer" className="link link-hover">
                {name}
              </a>
            ))}
          </nav>
        )}
      </div>
    </footer>
  );
}
