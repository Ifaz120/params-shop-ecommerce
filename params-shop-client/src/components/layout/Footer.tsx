import Link from 'next/link';
import Reveal from '@/components/ui/Reveal';
import { siteConfig } from '@/config/site';
import { getStore } from '@/lib/store';
import FooterAccount from './FooterAccount';
import StoreMark, { hasBrandLogo } from './StoreMark';

// Note: no `new Date().getFullYear()` here. With cacheComponents on, reading the current time
// during render makes Next treat the component as dynamic; a fixed footer is simpler for now.
// Taller rows on phones, so a thumb can hit them.
const footerLink = 'link link-hover max-sm:py-1.5';

export default async function Footer() {
  const store = await getStore();
  const hasContact = store.phone || store.email || store.address;

  return (
    <Reveal as="footer" className="mt-12 border-t border-base-300">
      <div className="footer mx-auto max-w-7xl px-4 pt-10 pb-8 break-words max-sm:grid-cols-2 sm:footer-horizontal sm:px-10">
        <aside className="min-w-0 max-sm:col-span-2">
          {/* Unlike the header, a long name wraps here instead of being cut off. */}
          <div className="max-w-xs font-display text-lg font-bold wrap-anywhere">
            {hasBrandLogo(store) ? <StoreMark name={store.name} logo={store.logo} /> : store.name}
          </div>
          <p className="max-w-xs text-sm text-base-content/70">{siteConfig.description}</p>
        </aside>
        <nav>
          <h6 className="footer-title">Shop</h6>
          {siteConfig.mainNav.map((item) => (
            <Link key={item.href} href={item.href} className={footerLink}>
              {item.label}
            </Link>
          ))}
        </nav>
        <nav>
          <h6 className="footer-title">Account</h6>
          <FooterAccount linkClass={footerLink} />
        </nav>
        {/* Each block appears only when something was saved for it. */}
        {hasContact && (
          <address className="min-w-0 not-italic wrap-anywhere max-sm:col-span-2">
            <h6 className="footer-title">Contact</h6>
            {store.phone && (
              <a href={`tel:${store.phone.replace(/[ -]/g, '')}`} className={footerLink}>{store.phone}</a>
            )}
            {store.email && <a href={`mailto:${store.email}`} className={footerLink}>{store.email}</a>}
            {store.address && <p className="max-w-xs">{store.address}</p>}
          </address>
        )}
        {store.social.length > 0 && (
          <nav>
            <h6 className="footer-title">Follow us</h6>
            {store.social.map(({ name, url }) => (
              <a key={name} href={url} target="_blank" rel="noopener noreferrer" className={footerLink}>
                {name}
              </a>
            ))}
          </nav>
        )}
      </div>
      <div className="mx-auto flex max-w-7xl flex-wrap justify-center gap-x-6 gap-y-1 px-4 pb-[calc(1.5rem+env(safe-area-inset-bottom))] text-sm text-base-content/70 sm:justify-start sm:px-10">
        <Link href="/privacy" className="link link-hover max-sm:py-1.5">Privacy Policy</Link>
        <Link href="/terms" className="link link-hover max-sm:py-1.5">Terms of Service</Link>
      </div>
    </Reveal>
  );
}
