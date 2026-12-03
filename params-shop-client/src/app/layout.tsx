// ROOT LAYOUT: wraps every page. Navbar + footer live here, so they stay
// on screen (and keep their state) while you navigate between pages.
import type { Metadata, Viewport } from 'next';
import { Suspense } from 'react';
import { Bricolage_Grotesque, Geist, Geist_Mono } from 'next/font/google';
import { siteConfig } from '@/config/site';
import { getStore } from '@/lib/store';
import AuthProvider from '@/components/auth/AuthProvider';
import FeedbackProvider from '@/components/ui/Feedback';
import CartProvider from '@/components/cart/CartProvider';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import HideOnAdmin from '@/components/layout/HideOnAdmin';
import { THEME_COLORS } from '@/lib/theme';
import './globals.css';

const geistSans = Geist({ variable: '--font-geist-sans', subsets: ['latin'] });
const geistMono = Geist_Mono({ variable: '--font-geist-mono', subsets: ['latin'] });
// Headings only. `opsz` lets the letter shapes adapt to the size they are shown at.
const bricolage = Bricolage_Grotesque({ variable: '--font-bricolage', subsets: ['latin'], axes: ['opsz'] });

// A function, not a fixed object: the name comes from the Store Settings.
export async function generateMetadata(): Promise<Metadata> {
  const { name } = await getStore();
  return {
    // Pages set just `title: 'Cart'` and the browser tab shows "Cart | <shop name>".
    title: { default: name, template: `%s | ${name}` },
    description: siteConfig.description,
  };
}

// viewportFit 'cover' lets the page reach under the notch; bars then pad themselves with env(safe-area-*).
// interactiveWidget: on Android the keyboard shrinks the page, so bottom bars stay above it.
export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  viewportFit: 'cover',
  interactiveWidget: 'resizes-content',
};

// Runs in the browser BEFORE the page is painted: picks the saved theme (or the OS preference)
// and puts it on <html data-theme>. It also adds <meta name="theme-color"> (the colour of the phone's
// browser bar), which ThemeToggle keeps up to date. Doing this in React would flash the wrong theme first.
const themeScript = `(function(){try{var t=localStorage.getItem('theme')}catch(e){}if(t!=='light'&&t!=='dark'){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.dataset.theme=t;document.documentElement.classList.add('js');var m=document.createElement('meta');m.name='theme-color';m.content=${JSON.stringify(THEME_COLORS)}[t];document.head.appendChild(m)})()`;

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    // suppressHydrationWarning: the script above changes data-theme before React loads, which is expected.
    <html
      lang="en"
      // Smooth scrolling is on for links to a spot on the same page (globals.css); this tells Next.js to switch it off
      // while changing pages, so a new page starts at the top straight away instead of gliding there.
      data-scroll-behavior="smooth"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${bricolage.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-full flex-col bg-base-100 text-base-content">
        <FeedbackProvider>
        <AuthProvider>
          <CartProvider>
            <Navbar />
            <main className="mx-auto w-full max-w-7xl flex-1 overflow-x-clip px-4 py-8 print:max-w-none print:p-0">{children}</main>
            {/* <Suspense>: on pages like /products/[slug] the path is only known at request time. */}
            <Suspense fallback={<Footer />}>
              <HideOnAdmin>
                <Footer />
              </HideOnAdmin>
            </Suspense>
          </CartProvider>
        </AuthProvider>
        </FeedbackProvider>
      </body>
    </html>
  );
}
