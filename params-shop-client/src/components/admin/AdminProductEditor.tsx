'use client';
// /admin/products/<id>: details, variants, options and delete. Each part is saved on its own;
// the server answers with the whole product, which the page then shows.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLayoutEffect, useState } from 'react';
import StatusMessage from '@/components/checkout/StatusMessage';
import { useMyData } from '@/components/orders/useMyData';
import { detailsBody, detailsOf, problemText } from '@/lib/adminProducts';
import { authFetch } from '@/lib/session';
import type { Product } from '@/types/product';
import ChoicePictures from './ChoicePictures';
import { card, primary, small } from './formStyles';
import ProductDetailsFields from './ProductDetailsFields';
import ProductOptions from './ProductOptions';
import ProductVariants, { type Save } from './ProductVariants';

export default function AdminProductEditor({ productId }: { productId: string }) {
  const router = useRouter();
  const path = /^[0-9a-f]{24}$/i.test(productId) ? `/products/all/${productId}` : null;
  const { value, reload, replace } = useMyData<Product>(path);
  const [message, setMessage] = useState<{ text: string; isError: boolean } | null>(null);
  const [busy, setBusy] = useState(false);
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

  return (
    <>
      <p className="mb-2 text-sm">
        <Link href="/admin/products" className="link link-primary font-semibold">← All products</Link>
      </p>
      <div className="mb-6 flex flex-wrap items-center gap-3">
        <h1 className="font-display text-3xl font-bold tracking-tight break-words sm:text-4xl">{product.name}</h1>
        {product.isActive ? (
          // The shop page exists only if the category is visible and something is on sale.
          <Link href={`/products/${product.slug}`} className={small}>View in shop</Link>
        ) : (
          <span className="badge badge-neutral h-auto py-1">Hidden</span>
        )}
      </div>

      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-6 lg:grid-cols-2">
        {/* key: fresh fields when the saved details change. */}
        <Details key={JSON.stringify(detailsOf(product))} product={product} busy={busy} save={save} />
        <div className="space-y-6">
          <ProductVariants product={product} busy={busy} save={save} />
          <ProductOptions
            key={JSON.stringify([product._id, product.options, product.variants.map((v) => v._id)])}
            product={product} busy={busy} save={save} />
          <DeleteProduct key={product._id} product={product} busy={busy} onDelete={remove} />
        </div>
      </div>

      {/* Stays in view: the button just pressed may be far down the page. */}
      {message && (
        <div role={message.isError ? 'alert' : 'status'}
          className={`fixed inset-x-3 bottom-3 z-40 mx-auto flex max-w-xl items-center gap-3 rounded-2xl border bg-base-100 px-4 py-3 text-sm font-medium shadow-xl ${message.isError ? 'border-error text-error' : 'border-success'}`}>
          <span className="min-w-0 flex-1 break-words">{message.text}</span>
          <button type="button" onClick={() => setMessage(null)} className="btn btn-ghost btn-sm btn-circle" aria-label="Close message">
            ✕
          </button>
        </div>
      )}
    </>
  );
}

function Details({ product, busy, save }: { product: Product; busy: boolean; save: Save }) {
  const [draft, setDraft] = useState(() => detailsOf(product));
  const [uploading, setUploading] = useState(false);
  const changed = JSON.stringify(draft) !== JSON.stringify(detailsOf(product));

  return (
    <form aria-label="Details" className={`${card} space-y-4`}
      onSubmit={(event) => {
        event.preventDefault();
        save(`/products/${product._id}`, 'PATCH', detailsBody(draft), 'Details saved.');
      }}>
      <h2 className="font-display text-xl font-bold">Details</h2>
      <ProductDetailsFields draft={draft} onChange={setDraft} onUploading={setUploading} />
      <ChoicePictures options={product.options} draft={draft} onChange={setDraft} />
      <button type="submit" disabled={busy || uploading || !changed} className={primary}>
        Save details
      </button>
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
