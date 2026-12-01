'use client';
// /admin/products/<id>: details, variants, options and delete. Each part is saved on its own;
// the server answers with the whole product, which the page then shows.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLayoutEffect, useState } from 'react';
import StatusMessage from '@/components/checkout/StatusMessage';
import { useMyData } from '@/components/orders/useMyData';
import { detailsBody, detailsOf, problemText } from '@/lib/adminProducts';
import { ApiError } from '@/lib/api';
import { authFetch } from '@/lib/session';
import type { Product } from '@/types/product';
import ChoicePictures from './ChoicePictures';
import AdminHeader from './AdminHeader';
import { card, primary, small } from './formStyles';
import Pill from './Pill';
import SaveBar from './SaveBar';
import Toast, { type Message } from './Toast';
import ProductDetailsFields from './ProductDetailsFields';
import ProductOptions from './ProductOptions';
import ProductVariants, { type Save } from './ProductVariants';

const PARTS = ['Details', 'Variants', 'Options'] as const;
type Part = (typeof PARTS)[number];

export default function AdminProductEditor({ productId }: { productId: string }) {
  const router = useRouter();
  const path = /^[0-9a-f]{24}$/i.test(productId) ? `/products/all/${productId}` : null;
  const { value, reload, replace } = useMyData<Product>(path);
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);
  // On narrow screens one part shows at a time; the others stay mounted, so nothing typed is lost.
  const [part, setPart] = useState<Part>('Details');
  useLayoutEffect(() => () => setMessage(null), []);

  if (value === null) return <div className="skeleton h-96 rounded-3xl" role="status" aria-label="Loading product" />;
  if (value === 'missing' || value === 'failed') {
    const missing = value === 'missing';
    return (
      <StatusMessage title={missing ? 'Product not found' : 'We couldn’t load the product'}
        text={missing ? 'No product has this address.' : 'Check your connection and try again.'}>
        {missing ? (
          <Link href="/admin/products" className={primary}>All products</Link>
        ) : (
          <button type="button" onClick={reload} className={primary}>Try again</button>
        )}
      </StatusMessage>
    );
  }

  const product = value.data;

  const save: Save = async (url, method, body, success) => {
    setBusy(true);
    setMessage(null);
    try {
      const { data } = await authFetch<Product>(url, { method, body });
      replace(data);
      setMessage({ text: success, isError: false });
      return true;
    } catch (error) {
      setMessage({ text: problemText(error), isError: true });
      // Refused because something changed meanwhile (e.g. a sale): show the current numbers.
      if (error instanceof ApiError && error.status === 409) reload();
      return false;
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    setMessage(null);
    try {
      await authFetch(`/products/${product._id}`, { method: 'DELETE' });
      router.push('/admin/products');
    } catch (error) {
      setMessage({ text: problemText(error), isError: true });
    } finally {
      setBusy(false);
    }
  };

  const shown = (name: Part) => (part === name ? '' : 'hidden xl:block');

  return (
    <>
      <AdminHeader back={{ href: '/admin/products', label: 'Products' }} title={product.name}
        badge={!product.isActive && <Pill>Hidden</Pill>}>
        {/* The shop page exists only if the category is visible and something is on sale. */}
        {product.isActive && <Link href={`/products/${product.slug}`} className={small}>View in shop</Link>}
      </AdminHeader>

      <div role="group" aria-label="Part of the product" className="mb-4 grid grid-cols-3 gap-1 rounded-full bg-base-300/60 p-1 xl:hidden dark:bg-base-200">
        {PARTS.map((name) => (
          <button key={name} type="button" onClick={() => setPart(name)} aria-pressed={part === name}
            className="press h-10 cursor-pointer rounded-full text-sm font-semibold aria-pressed:bg-base-200 aria-pressed:shadow dark:aria-pressed:bg-base-300">
            {name}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 xl:grid-cols-2 xl:gap-6">
        <div className={`space-y-4 ${shown('Details')}`}>
          {/* key: fresh fields when the saved details change. */}
          <Details key={JSON.stringify(detailsOf(product))} product={product} busy={busy} save={save} />
          <DeleteProduct key={product._id} product={product} busy={busy} onDelete={remove} />
        </div>
        <div className="space-y-4 xl:space-y-6">
          <div className={shown('Variants')}>
            <ProductVariants product={product} busy={busy} save={save} />
          </div>
          <div className={shown('Options')}>
            <ProductOptions
              key={JSON.stringify([product._id, product.options, product.variants.map((v) => v._id)])}
              product={product} busy={busy} save={save} />
          </div>
        </div>
      </div>

      <Toast message={message} onClose={() => setMessage(null)} />
    </>
  );
}

function Details({ product, busy, save }: { product: Product; busy: boolean; save: Save }) {
  const [draft, setDraft] = useState(() => detailsOf(product));
  const [uploading, setUploading] = useState(false);
  const changed = JSON.stringify(draft) !== JSON.stringify(detailsOf(product));

  return (
    <form aria-label="Details" className="space-y-4"
      onSubmit={(event) => {
        event.preventDefault();
        save(`/products/${product._id}`, 'PATCH', detailsBody(draft), 'Details saved.');
      }}>
      <div className={`${card} space-y-4`}>
        <h2 className="font-display text-lg font-bold">Details</h2>
        <ProductDetailsFields draft={draft} onChange={setDraft} onUploading={setUploading} />
        <ChoicePictures options={product.options} draft={draft} onChange={setDraft} />
      </div>
      {/* Appears with the first change. */}
      {(changed || uploading) && (
        <SaveBar>
          <button type="submit" disabled={busy || uploading} className={`${primary} flex-1`}>
            Save details
          </button>
        </SaveBar>
      )}
    </form>
  );
}

// Ordered products are deactivated, never deleted.
function DeleteProduct({ product, busy, onDelete }: { product: Product; busy: boolean; onDelete: () => void }) {
  const [asking, setAsking] = useState(false);
  useLayoutEffect(() => () => setAsking(false), []);
  const ordered = product.variants.some((v) => v.hasBeenOrdered);

  return (
    <section className={card}>
      <h2 className="mb-2 font-bold">Delete product</h2>
      {ordered ? (
        <p className="text-sm text-base-content/70">
          It has been ordered, so it can’t be deleted. Switch off “Visible to customers” to take it out of the shop.
        </p>
      ) : !asking ? (
        <button type="button" className={`${small} text-error`} onClick={() => setAsking(true)}>
          Delete product
        </button>
      ) : (
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-sm font-medium">Delete for good?</span>
          <button type="button" disabled={busy} onClick={onDelete} className="press btn btn-sm btn-error rounded-full">
            Yes, delete
          </button>
          <button type="button" disabled={busy} onClick={() => setAsking(false)} className={small}>
            Keep it
          </button>
        </div>
      )}
    </section>
  );
}
