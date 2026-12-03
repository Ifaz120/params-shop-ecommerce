import type { Metadata } from 'next';
import { getStore } from '@/lib/store';
import { LegalPage, LegalSection } from '@/components/layout/LegalPage';

export const metadata: Metadata = { title: 'Privacy Policy' };

export default async function PrivacyPage() {
  const store = await getStore();

  return (
    <LegalPage title="Privacy Policy" updated="3 December 2026">
      <p className="leading-relaxed text-base-content/80">
        This policy explains what {store.name} (&ldquo;we&rdquo;) collects when you use this website, why, and what
        you can ask us to do with it.
      </p>

      <LegalSection title="What we collect">
        <ul>
          <li>
            <strong>Google sign-in:</strong> your name, email address and profile picture, as shared by your Google
            account. We never see your Google password.
          </li>
          <li>
            <strong>Delivery details:</strong> the phone number and addresses you enter at checkout or save in your
            account.
          </li>
          <li>
            <strong>Orders and cart:</strong> what you add to your cart and the orders you place, with their status,
            courier and tracking number.
          </li>
          <li>
            <strong>Online payments:</strong> when you pay online, the amount, the payment&apos;s status, the
            transaction numbers and the payment method (for example bKash or a Visa card). Your card number, PIN and
            bKash/Nagad password are entered on SSLCommerz&apos;s page and never reach us.
          </li>
          <li>
            <strong>Technical data:</strong> a sign-in cookie and your light/dark theme choice (see Cookies).
          </li>
        </ul>
      </LegalSection>

      <LegalSection title="How we use it">
        <ul>
          <li>To sign you in and keep your account and cart.</li>
          <li>To process, deliver and track your orders and to contact you about them.</li>
          <li>To take online payments, refund them when an order is cancelled, and spot payments that look fraudulent.</li>
          <li>To run and protect the shop (for example, blocking misuse).</li>
        </ul>
        <p>We do not sell your data and we do not use it for advertising.</p>
      </LegalSection>

      <LegalSection title="Who handles it">
        <p>We use these services to run the shop. They process data only to provide their service to us:</p>
        <ul>
          <li>Google, for sign-in.</li>
          <li>
            SSLCommerz, our payment provider, for online payments. When you pay online it receives your name, email,
            phone number, address and the order amount, and you enter your payment details on its page. Its own privacy
            policy applies to what you enter there.
          </li>
          <li>Vercel and Render, to host the website and its server.</li>
          <li>MongoDB Atlas, where account and order data is stored.</li>
          <li>Cloudinary, which stores product pictures uploaded by the shop.</li>
          <li>Delivery couriers, who receive your name, phone number and address so they can deliver your order.</li>
        </ul>
      </LegalSection>

      <LegalSection title="Cookies and storage">
        <p>
          We use one httpOnly cookie that keeps you signed in, and your browser&apos;s local storage to remember your
          theme. We do not use advertising or tracking cookies.
        </p>
      </LegalSection>

      <LegalSection title="Your choices">
        <p>
          You can edit your name, phone number and saved addresses on your account page. You can ask us to see,
          correct or delete your data, including your account, by contacting us below. We may keep order records
          where we need them for accounting or legal reasons.
        </p>
      </LegalSection>

      <LegalSection title="Security">
        <p>
          Connections to the site are encrypted, and access to orders and customer data is limited to the shop&apos;s
          administrators. No system is perfectly secure, but we take reasonable steps to protect your data.
        </p>
      </LegalSection>

      <LegalSection title="Contact">
        <p>
          {store.email ? (
            <>
              Questions about this policy or your data: <a href={`mailto:${store.email}`}>{store.email}</a>.
            </>
          ) : (
            <>Questions about this policy or your data: use the contact details in the page footer.</>
          )}
        </p>
        <p>We may update this policy; the date at the top shows when it last changed.</p>
      </LegalSection>
    </LegalPage>
  );
}
