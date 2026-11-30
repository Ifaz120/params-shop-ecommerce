'use client';
// /admin/products/new: details, options and every variant, saved in one go.
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { useLayoutEffect, useState } from 'react';
import { detailsBody, emptyDetails, problemText } from '@/lib/adminProducts';
import { authFetch } from '@/lib/session';
import type { Product } from '@/types/product';
import { card, primary } from './formStyles';
import OptionsBuilder, { buildBody, emptyBuild } from './OptionsBuilder';
import ProductDetailsFields from './ProductDetailsFields';

export default function NewProduct() {
  const router = useRouter();
  const [details, setDetails] = useState(emptyDetails);
  const [build, setBuild] = useState(emptyBuild);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [problem, setProblem] = useState('');

  // Next.js keeps a left page alive. A typed draft is worth keeping; an old error is not.
  useLayoutEffect(() => () => setProblem(''), []);

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setProblem('');
    try {
      const { data } = await authFetch<Product>('/products', {
        method: 'POST',
        body: { ...detailsBody(details), ...buildBody(build) },
      });
      setDetails(emptyDetails);
      setBuild(emptyBuild);
      router.push(`/admin/products/${data._id}`);
    } catch (error) {
      setProblem(problemText(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <p className="mb-2 text-sm">
        <Link href="/admin/products" className="link link-primary font-semibold">← All products</Link>
      </p>
      <h1 className="mb-6 font-display text-3xl font-bold tracking-tight sm:text-4xl">New product</h1>
      <form onSubmit={submit} className="max-w-3xl space-y-6">
        <section className={card}>
          <h2 className="mb-3 font-display text-xl font-bold">Details</h2>
          <ProductDetailsFields draft={details} onChange={setDetails} onUploading={setUploading} />
        </section>
        <section className={card}>
          <h2 className="mb-3 font-display text-xl font-bold">Options and variants</h2>
          <OptionsBuilder build={build} onChange={setBuild} />
        </section>
        {problem && (
          <p role="alert" className="rounded-2xl border border-error px-4 py-3 text-sm font-medium text-error">
            {problem}
          </p>
        )}
        <button type="submit" disabled={busy || uploading} className={primary}>
          {busy && <span className="loading loading-spinner loading-sm" />}
          Add product
        </button>
      </form>
    </>
  );
}
