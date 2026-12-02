import type { Metadata } from 'next';
import Link from 'next/link';
import { getStore } from '@/lib/store';
import { LegalPage, LegalSection } from '@/components/layout/LegalPage';

export const metadata: Metadata = { title: 'Terms of Service' };

export default async function TermsPage() {
  const store = await getStore();

  return (
    <LegalPage title="Terms of Service" updated="2 December 2026">
      <p className="leading-relaxed text-base-content/80">
        By using this website and placing an order with {store.name}, you agree to these terms.
      </p>

      <LegalSection title="Your account">
        <p>
          You sign in with your Google account. You are responsible for activity on your account. We may block an
          account that is used to misuse the shop.
        </p>
      </LegalSection>

      <LegalSection title="Products and prices">
        <p>
          We do our best to show accurate descriptions, pictures, prices and stock. Prices are in Bangladeshi taka.
          If something is listed wrongly or runs out of stock, we may cancel the affected order and tell you.
        </p>
      </LegalSection>

      <LegalSection title="Orders and payment">
        <p>
          Placing an order is a request to buy. An order is accepted when we confirm it. Payment is Cash on Delivery:
          you pay the courier when the order arrives. The delivery fee shown at checkout is added to the total.
        </p>
      </LegalSection>

      <LegalSection title="Delivery">
        <p>
          We deliver within Bangladesh to the address you give. Please provide a correct address and a phone number
          you can answer, because couriers call before delivery. Delivery times are estimates, not guarantees.
        </p>
      </LegalSection>

      <LegalSection title="Cancellations and returns">
        <p>
          You can cancel an order from your orders page until we start working on it. After that, contact us. If a
          product arrives damaged or wrong, contact us as soon as possible and we will sort it out with you.
        </p>
      </LegalSection>

      <LegalSection title="Using the site">
        <p>
          Don&apos;t misuse the site: no attempts to break it, scrape it at scale, or place orders you do not intend
          to accept. We may change or stop parts of the site at any time.
        </p>
      </LegalSection>

      <LegalSection title="Liability">
        <p>
          We are not liable for losses beyond the price of the products you ordered, except where the law says
          otherwise.
        </p>
      </LegalSection>

      <LegalSection title="Privacy and contact">
        <p>
          How we handle your data is in our <Link href="/privacy">Privacy Policy</Link>.{' '}
          {store.email ? (
            <>
              Questions: <a href={`mailto:${store.email}`}>{store.email}</a>.
            </>
          ) : (
            <>Questions: use the contact details in the page footer.</>
          )}
        </p>
        <p>We may update these terms; the date at the top shows when they last changed.</p>
      </LegalSection>
    </LegalPage>
  );
}
