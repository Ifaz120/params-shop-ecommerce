'use client';
// The checkout itself: address, payment method, summary, "Place order".
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useCallback, useEffect, useLayoutEffect, useState, type FormEvent } from 'react';
import { useToast } from '@/components/ui/Feedback';
import Reveal from '@/components/ui/Reveal';
import { useCart } from '@/components/cart/CartProvider';
import { ApiError, apiFetch } from '@/lib/api';
import { checkAddress, cleanAddress, deliveryFee, emptyAddress as empty, fromSaved, type AddressErrors } from '@/lib/delivery';
import { formatPrice } from '@/lib/format';
import { startPayment } from '@/lib/payments';
import { authFetch } from '@/lib/session';
import type { Cart } from '@/types/cart';
import type { DeliveryAddress, Order, SavedAddress, StoreSettings } from '@/types/order';
import type { User } from '@/types/user';
import AddressFields from './AddressFields';

export default function CheckoutForm({ cart, user }: { cart: Cart; user: User }) {
  const router = useRouter();
  const { reload } = useCart();
  const toast = useToast();
  const [address, setAddress] = useState<DeliveryAddress>({ ...empty, fullName: user.name, phone: user.phone ?? '' });
  const [saved, setSaved] = useState<SavedAddress[]>([]);
  const [chosen, setChosen] = useState(''); // id of the saved address in use, '' = a new one
  const [save, setSave] = useState(true);
  const [errors, setErrors] = useState<AddressErrors>({});
  const [settings, setSettings] = useState<StoreSettings | null>(null);
  const [settingsFailed, setSettingsFailed] = useState(false);
  const [problem, setProblem] = useState('');
  const [method, setMethod] = useState<'cod' | 'online'>('cod');
  const [state, setState] = useState<'editing' | 'placing' | 'placed'>('editing');

  const loadSettings = useCallback(
    () =>
    apiFetch<StoreSettings>('/settings').then(
      ({ data }) => {
        setSettings(data);
        setSettingsFailed(false);
      },
      () => {
        setSettingsFailed(true);
        toast.error('Could not load the delivery charges. Try again.');
      },
    ),
    [toast],
  );

  useEffect(() => {
    void loadSettings(); // fees may have changed: ask each time the page is shown
  }, [loadSettings]);

  useEffect(() => {
    authFetch<User & { addresses: SavedAddress[] }>('/users/me').then(
      ({ data }) => {
        setSaved(data.addresses);
        const first = data.addresses.find((a) => a.isDefault) ?? data.addresses[0];
        // don't overwrite something already typed
        if (first) {
          setAddress((now) => (now.addressLine || now.district ? now : fromSaved(first)));
          setChosen((now) => now || first._id);
        }
      },
      () => undefined, // no saved addresses to offer: the empty form still works
    );
  }, []);

  // Next.js keeps a left page alive: forget old messages, keep what was typed.
  useLayoutEffect(
    () => () => {
      setProblem('');
      setState('editing');
    },
    [],
  );

  const pick = (id: string) => {
    const match = saved.find((a) => a._id === id);
    setChosen(id);
    setAddress(match ? fromSaved(match) : { ...empty, fullName: user.name });
    setErrors({});
  };

  const edit = (field: keyof DeliveryAddress, value: string) => {
    setAddress({ ...address, [field]: value });
    setChosen(''); // an edited saved address counts as a new one
    if (errors[field]) setErrors({ ...errors, [field]: undefined });
  };

  const subtotal = cart.summary.subtotal;
  const fee = settings && address.district ? deliveryFee(settings, address.district, subtotal) : null;

  const placeOrder = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const form = event.currentTarget;
    const clean = cleanAddress(address);
    const found = checkAddress(clean);
    setErrors(found);
    setProblem('');
    const firstWrong = Object.keys(found)[0];
    if (firstWrong) {
      toast.error('Please check the highlighted fields.');
      (form.elements.namedItem(firstWrong) as HTMLElement).focus();
      return;
    }

    setState('placing');
    try {
      // Only the address and payment method are sent. Items and prices come from the server's cart.
      const { data: order } = await authFetch<Order>('/orders', {
        method: 'POST',
        body: { deliveryAddress: clean, paymentMethod: method },
      });
      if (save && !chosen) {
        // a nice extra: the order is already placed, so a failure here is ignored
        await authFetch('/users/me/addresses', { method: 'POST', body: clean }).catch(() => undefined);
      }
      setState('placed');
      void reload(); // the server emptied the cart
      if (method === 'online') {
        toast.success(`Order ${order.orderNumber} placed. Opening the payment page…`);
        // The order exists (and is kept for a while). Now go and pay for it. If the payment page can't be
        // opened, the order page has a "Pay now" button, so nothing is lost.
        try {
          window.location.assign(await startPayment(order._id));
        } catch {
          toast.error('We could not open the payment page. You can pay from your order page.');
          router.replace(`/orders/${order._id}?payment=error`);
        }
        return;
      }
      toast.success(`Order ${order.orderNumber} placed. Thank you!`);
      router.replace(`/checkout/success?order=${order._id}`);
    } catch (error) {
      setState('editing');
      if (!(error instanceof ApiError) || error.status === 0 || error.status >= 500) {
        // We can't know whether the order was created before the connection failed.
        const text = 'We could not confirm your order. Check your cart: if it is empty, the order was placed, so please do not order again.';
        setProblem(text);
        toast.error(text, { duration: 12000 });
      } else if (error.status === 400 && error.errorSources.some((s) => String(s.path).startsWith('deliveryAddress.'))) {
        setErrors(Object.fromEntries(error.errorSources.map((s) => [String(s.path).split('.').pop(), s.message])));
        toast.error('Please check the highlighted fields.');
      } else {
        setProblem(error.message); // stock ran out, cart changed, ...
        toast.error(error.message);
      }
      void reload();
    }
  };

  if (state === 'placed') {
    return (
      <p role="status" className="py-12 text-center">
        {method === 'online' ? 'Order placed. Opening the payment page…' : 'Order placed. Loading your confirmation…'}
      </p>
    );
  }

  return (
    <form method="post" noValidate onSubmit={placeOrder}
      className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-[minmax(0,1fr)_22rem] lg:gap-10">
      <Reveal from="left" delay={100} className="space-y-6">
        <section className="rounded-3xl bg-base-200 p-5 sm:p-6">
          <h2 className="mb-4 font-display text-xl font-bold">Delivery address</h2>
          {saved.length > 0 && (
            <label className="mb-4 block">
              <span className="mb-1.5 block text-sm font-semibold">Use a saved address</span>
              <select value={chosen} onChange={(e) => pick(e.target.value)}
                className="select select-lg w-full rounded-full border-base-300 bg-base-100 text-base">
                {saved.map((a) => (
                  <option key={a._id} value={a._id}>
                    {a.fullName}, {a.addressLine}, {a.district}
                  </option>
                ))}
                <option value="">A new address</option>
              </select>
            </label>
          )}
          <AddressFields address={address} errors={errors} onChange={edit} />
          {!chosen && (
            <label className="tap mt-4 flex cursor-pointer items-center gap-3">
              <input type="checkbox" checked={save} onChange={(e) => setSave(e.target.checked)}
                className="checkbox checkbox-primary checkbox-sm" />
              Save this address for next time
            </label>
          )}
        </section>

        <section className="rounded-3xl bg-base-200 p-5 sm:p-6">
          <h2 className="mb-3 font-display text-xl font-bold">Payment</h2>
          <fieldset className="space-y-2">
            <legend className="sr-only">Payment method</legend>
            {([
              ['cod', 'Cash on Delivery', 'Pay the courier when your order arrives.'],
              ['online', 'Pay online', 'bKash, Nagad, cards and bank transfer, through SSLCommerz. Your order is kept for 30 minutes while you pay.'],
            ] as const).map(([value, title, text]) => (
              <label key={value}
                className={`tap flex cursor-pointer items-start gap-3 rounded-2xl border p-4 ${method === value ? 'border-primary bg-base-100' : 'border-base-300'}`}>
                <input type="radio" name="paymentMethod" value={value} checked={method === value}
                  onChange={() => setMethod(value)} className="radio radio-primary mt-0.5" />
                <span>
                  <span className="block font-semibold">{title}</span>
                  <span className="block text-sm text-base-content/70">{text}</span>
                </span>
              </label>
            ))}
          </fieldset>
        </section>
      </Reveal>

      <Reveal as="section" from="right" delay={160} aria-label="Order summary" className="rounded-3xl bg-base-200 p-5 break-words lg:sticky lg:top-20">
        <h2 className="mb-3 font-bold">Your order</h2>
        <ul className="mb-4 space-y-2 border-b border-base-300 pb-4 text-sm">
          {cart.items.map((line) => (
            <li key={line.variantId} className="flex justify-between gap-3">
              <span className="min-w-0">
                {line.product.name}
                {line.variant && line.variant.values.length > 0 && ` (${line.variant.title})`} × {line.quantity}
              </span>
              <span className="tabular-nums">{formatPrice(line.lineTotal)}</span>
            </li>
          ))}
        </ul>
        <dl className="space-y-1 tabular-nums">
          <div className="flex justify-between gap-3">
            <dt>Subtotal</dt>
            <dd>{formatPrice(subtotal)}</dd>
          </div>
          <div className="flex justify-between gap-3">
            <dt>Delivery</dt>
            <dd>{fee === null ? <span className="text-sm text-base-content/70">choose a district</span> : fee === 0 ? 'Free' : formatPrice(fee)}</dd>
          </div>
          <div className="flex justify-between gap-3 border-t border-base-300 pt-2 text-xl font-bold" aria-live="polite">
            <dt>Total</dt>
            <dd>{fee === null ? '—' : formatPrice(subtotal + fee)}</dd>
          </div>
        </dl>

        {settingsFailed && (
          <p className="mt-3 text-sm font-medium text-error">
            Could not load delivery charges.{' '}
            <button type="button" onClick={() => void loadSettings()} className="link">
              Try again
            </button>
          </p>
        )}
        {problem && (
          <p className="mt-3 rounded-2xl border border-error px-4 py-3 text-sm font-medium text-error">
            {problem}
          </p>
        )}

        <button type="submit" disabled={state === 'placing' || !settings}
          className="press btn btn-accent btn-lg mt-4 w-full rounded-full text-base">
          {state === 'placing' && <span className="loading loading-spinner loading-sm" />}
          {state === 'placing' ? 'Placing order…' : method === 'online' ? 'Place order and pay' : 'Place order'}
        </button>
        <p className="mt-3 text-center text-sm">
          <Link href="/cart" className="link link-primary tap inline-flex items-center font-semibold">
            Back to cart
          </Link>
        </p>
      </Reveal>
    </form>
  );
}
