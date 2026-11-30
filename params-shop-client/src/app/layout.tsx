// ROOT LAYOUT: wraps every page. Navbar + footer live here, so they stay
// on screen (and keep their state) while you navigate between pages.
import type { Metadata } from 'next';
import { Suspense } from 'react';
import { Bricolage_Grotesque, Geist, Geist_Mono } from 'next/font/google';
import { siteConfig } from '@/config/site';
import { getStore } from '@/lib/store';
import AuthProvider from '@/components/auth/AuthProvider';
import CartProvider from '@/components/cart/CartProvider';
import Navbar from '@/components/layout/Navbar';
import Footer from '@/components/layout/Footer';
import HideOnAdmin from '@/components/layout/HideOnAdmin';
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

// Runs in the browser BEFORE the page is painted: picks the saved theme (or the OS preference)
// and puts it on <html data-theme>. Doing this in React would flash the wrong theme first.
const themeScript = `(function(){try{var t=localStorage.getItem('theme');if(t!=='light'&&t!=='dark'){t=matchMedia('(prefers-color-scheme: dark)').matches?'dark':'light'}document.documentElement.dataset.theme=t}catch(e){}})()`;

export default function RootLayout({ children }: LayoutProps<'/'>) {
  return (
    // suppressHydrationWarning: the script above changes data-theme before React loads, which is expected.
    <html
      lang="en"
      suppressHydrationWarning
      className={`${geistSans.variable} ${geistMono.variable} ${bricolage.variable} h-full antialiased`}
    >
      <head>
        <script dangerouslySetInnerHTML={{ __html: themeScript }} />
      </head>
      <body className="flex min-h-full flex-col bg-base-100 text-base-content">
        <AuthProvider>
          <CartProvider>
            <Navbar />
            <main className="mx-auto w-full max-w-7xl flex-1 px-4 py-8">{children}</main>
            {/* <Suspense>: on pages like /products/[slug] the path is only known at request time. */}
            <Suspense fallback={<Footer />}>
              <HideOnAdmin>
                <Footer />
              </HideOnAdmin>
            </Suspense>
          </CartProvider>
        </AuthProvider>
      </body>
    </html>
  );
}
