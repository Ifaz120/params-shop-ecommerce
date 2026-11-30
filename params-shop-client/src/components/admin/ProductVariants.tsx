'use client';
// The saved variants of one product (each saved on its own) and "add a variant".
import { useState } from 'react';
import { comboKey, combinations, comboTitle, draftOf, emptyVariant, variantBody, variantChanges } from '@/lib/adminProducts';
import type { Product, ProductVariant } from '@/types/product';
import { card, field, label, primary, small } from './formStyles';
import VariantFields from './VariantFields';

// Sends one change to the server. Resolves to true when it was saved.
export type Save = (path: string, method: string, body: object | undefined, success: string) => Promise<boolean>;
type Props = { product: Product; busy: boolean; save: Save };

export default function ProductVariants({ product, busy, save }: Props) {
  const missing = combinations(product.options).filter(
    (values) => !product.variants.some((v) => comboKey(v.values) === comboKey(values)),
  );

  return (
    <section className={card}>
      <h2 className="mb-3 font-display text-xl font-bold">Variants</h2>
      <ul className="space-y-3">
        {product.variants.map((v) => (
          // key: when the server's values change (a sale, a save), the row shows the new ones.
          <VariantRow key={`${v._id}:${v.sku}:${v.price}:${v.discountPrice}:${v.stock}`} product={product} variant={v}
            busy={busy} save={save} />
        ))}
      </ul>
      {product.options.length > 0 && missing.length > 0 && (
        <AddVariant key={missing.map(comboKey).join()} product={product} missing={missing} busy={busy} save={save} />
      )}
    </section>
  );
}

function VariantRow({ product, variant, busy, save }: Props & { variant: ProductVariant }) {
  const [draft, setDraft] = useState(() => draftOf(variant));
  const [asking, setAsking] = useState(false);
  const changes = variantChanges(variant, draft);
  const dirty = Object.keys(changes).length > 0;
  const path = `/products/${product._id}/variants/${variant._id}`;
  const title = variant.title;
  const canDelete = !variant.hasBeenOrdered && product.variants.length > 1;

  return (
    <li>
      <form aria-label={`Variant ${title}`} className="rounded-2xl border border-base-300 p-3"
        onSubmit={(event) => {
          event.preventDefault();
          if (dirty) save(path, 'PATCH', changes, `${title} saved.`);
        }}>
        <p className="mb-2 flex flex-wrap items-center gap-2 font-semibold break-all">
          {title}
          {!variant.isActive && <span className="badge badge-sm badge-neutral h-auto py-0.5">Not on sale</span>}
          {variant.isActive && variant.stock === 0 && <span className="badge badge-sm badge-error h-auto py-0.5">Sold out</span>}
        </p>
        <VariantFields name={title} draft={draft} onChange={setDraft} />
        <div className="mt-3 flex flex-wrap items-center gap-2">
          <button type="submit" disabled={busy || !dirty} className="press btn btn-sm btn-primary rounded-full">
            Save
          </button>
          <button type="button" disabled={busy} className={small} aria-label={`${variant.isActive ? 'Stop selling' : 'Sell'} ${title}`}
            onClick={() =>
              save(path, 'PATCH', { isActive: !variant.isActive },
                variant.isActive ? `${title} is no longer on sale.` : `${title} is on sale again.`)
            }>
            {variant.isActive ? 'Stop selling' : 'Sell again'}
          </button>
          {canDelete && !asking && (
            <button type="button" disabled={busy} className={`${small} text-error`} aria-label={`Delete ${title}`}
              onClick={() => setAsking(true)}>
              Delete
            </button>
          )}
          {asking && (
            <>
              <button type="button" disabled={busy} className="press btn btn-sm btn-error rounded-full"
                onClick={() => save(path, 'DELETE', undefined, `${title} deleted.`)}>
                Yes, delete
              </button>
              <button type="button" disabled={busy} className={small} onClick={() => setAsking(false)}>
                Keep it
              </button>
            </>
          )}
        </div>
      </form>
    </li>
  );
}

function AddVariant({ product, missing, busy, save }: Props & { missing: string[][] }) {
  const [chosen, setChosen] = useState(0);
  const [draft, setDraft] = useState(emptyVariant);
  const values = missing[chosen];

  return (
    <form aria-label="Add a variant" className="mt-4 space-y-3 border-t border-base-300 pt-4"
      onSubmit={(event) => {
        event.preventDefault();
        save(`/products/${product._id}/variants`, 'POST', variantBody(values, draft), `${comboTitle(values)} added.`);
      }}>
      <label className="block sm:max-w-xs">
        <span className={label}>Add a variant</span>
        <select value={chosen} onChange={(e) => setChosen(Number(e.target.value))} aria-label="New combination"
          className="select w-full rounded-full border-base-300 bg-base-100 text-base">
          {missing.map((combo, i) => (
            <option key={comboKey(combo)} value={i}>
              {comboTitle(combo)}
            </option>
          ))}
        </select>
      </label>
      <VariantFields name="new variant" draft={draft} onChange={setDraft} />
      <button type="submit" disabled={busy} className={primary}>
        Add variant
      </button>
    </form>
  );
}
