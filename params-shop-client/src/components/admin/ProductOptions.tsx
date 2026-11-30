'use client';
// Changing the options of a saved product:
//   - add values to an option (always possible), then add the new variants above;
//   - change the options themselves: every variant is rebuilt, only while nothing has been ordered.
import { useState } from 'react';
import { readOptions, splitList } from '@/lib/adminProducts';
import type { Product } from '@/types/product';
import { card, field, label, primary, secondary, small } from './formStyles';
import OptionsBuilder, { buildBody, type Build } from './OptionsBuilder';
import type { Save } from './ProductVariants';

type Props = { product: Product; busy: boolean; save: Save };

export default function ProductOptions({ product, busy, save }: Props) {
  const [texts, setTexts] = useState(() => product.options.map((o) => o.values.join(', ')));
  const [build, setBuild] = useState<Build | null>(null); // set while rebuilding
  const [problem, setProblem] = useState('');
  const ordered = product.variants.some((v) => v.hasBeenOrdered);
  const path = `/products/${product._id}/options`;
  const changed = product.options.some((o, i) => splitList(texts[i]).join() !== o.values.join());

  const rebuild = (event: React.FormEvent) => {
    event.preventDefault();
    if (!build) return;
    const names = (list: { name: string }[]) => list.map((o) => o.name.toLowerCase()).join('\u0000');
    if (names(readOptions(build.options)) === names(product.options)) {
      setProblem('The option names are unchanged. To add values, press Back and use the fields there.');
      return;
    }
    setProblem('');
    save(path, 'PUT', buildBody(build), 'Options rebuilt.');
  };

  return (
    <section className={card}>
      <h2 className="mb-3 font-display text-xl font-bold">Options</h2>

      {build ? (
        <form onSubmit={rebuild} aria-label="Rebuild options" className="space-y-4">
          <p className="text-sm text-base-content/70">
            This replaces every variant: enter prices and stock again. Customers’ carts lose the old choices.
          </p>
          <OptionsBuilder build={build} onChange={setBuild} />
          {problem && (
            <p role="alert" className="text-sm font-medium text-error">
              {problem}
            </p>
          )}
          <div className="flex flex-wrap gap-2">
            <button type="submit" disabled={busy} className={primary}>
              Replace variants
            </button>
            <button type="button" disabled={busy} className={secondary} onClick={() => setBuild(null)}>
              Back
            </button>
          </div>
        </form>
      ) : (
        <>
          {product.options.length ? (
            <form aria-label="Option values" className="space-y-3"
              onSubmit={(event) => {
                event.preventDefault();
                save(path, 'PUT', { options: product.options.map((o, i) => ({ name: o.name, values: splitList(texts[i]) })) },
                  'Option values saved.');
              }}>
              {product.options.map((option, i) => (
                <label key={option.name} className="block">
                  <span className={label}>{option.name} (values, separated by commas)</span>
                  <input value={texts[i]} required className={field}
                    onChange={(e) => setTexts(texts.map((t, j) => (j === i ? e.target.value : t)))} />
                </label>
              ))}
              <button type="submit" disabled={busy || !changed} className={primary}>
                Save values
              </button>
              <p className="text-sm text-base-content/70">
                New values appear under “Add a variant”. A value that a variant uses can’t be removed.
              </p>
            </form>
          ) : (
            <p className="text-sm text-base-content/70">This product has no options.</p>
          )}
          <div className="mt-4 border-t border-base-300 pt-4">
            {ordered ? (
              <p className="text-sm text-base-content/70">
                This product has been ordered, so options can’t be added, renamed or removed.
              </p>
            ) : (
              <button type="button" className={small}
                onClick={() => {
                  setProblem('');
                  setBuild({
                    options: product.options.map((o) => ({ name: o.name, values: o.values.join(', ') })),
                    rows: {},
                    skipped: [],
                  });
                }}>
                Add, rename or remove options
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
