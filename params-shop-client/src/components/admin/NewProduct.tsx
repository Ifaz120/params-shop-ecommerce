'use client';
// /admin/products/new: details, options and every variant, saved in one go.
import { useRouter } from 'next/navigation';
import { useLayoutEffect, useState } from 'react';
import { detailsBody, emptyDetails, problemText } from '@/lib/adminProducts';
import { useToast } from '@/components/ui/Feedback';
import { authFetch } from '@/lib/session';
import type { Product } from '@/types/product';
import AdminHeader from './AdminHeader';
import { card, heading, primary } from './formStyles';
import OptionsBuilder, { buildBody, emptyBuild } from './OptionsBuilder';
import ProductDetailsFields from './ProductDetailsFields';
import SaveBar from './SaveBar';

export default function NewProduct() {
  const router = useRouter();
  const [details, setDetails] = useState(emptyDetails);
  const [build, setBuild] = useState(emptyBuild);
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const toast = useToast();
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
      toast.success(`${data.name} was created. Add pictures and check the stock next.`);
      router.push(`/admin/products/${data._id}`);
    } catch (error) {
      setProblem(problemText(error));
      toast.error(problemText(error));
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <AdminHeader back={{ href: '/admin/products', label: 'Products' }} title="New product" />
      <form onSubmit={submit} className="max-w-3xl space-y-4">
        <section className={card}>
          <h2 className={heading}>Details</h2>
          <ProductDetailsFields draft={details} onChange={setDetails} onUploading={setUploading} />
        </section>
        <section className={card}>
          <h2 className={heading}>Options and variants</h2>
          <OptionsBuilder build={build} onChange={setBuild} />
        </section>
        {problem && (
          <p role="alert" className="rounded-2xl border border-error px-4 py-3 text-sm font-medium text-error">
            {problem}
          </p>
        )}
        <SaveBar>
          <button type="submit" disabled={busy || uploading} className={`${primary} flex-1`}>
            {busy && <span className="loading loading-spinner loading-sm" />}
            Add product
          </button>
        </SaveBar>
      </form>
    </>
  );
}
