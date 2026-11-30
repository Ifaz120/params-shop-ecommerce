'use client';
// Type the options ("Size: S, M, L") and get one row per combination to price and stock.
// Used for a new product, and to rebuild the options of one nobody has ordered yet.
import { comboKey, combinations, comboTitle, emptyVariant, MAX_OPTIONS, MAX_VARIANTS, readOptions, variantBody,
  type OptionDraft, type VariantDraft } from '@/lib/adminProducts';
import { field, label, small } from './formStyles';
import VariantFields from './VariantFields';

export type Build = {
  options: OptionDraft[];
  rows: Record<string, VariantDraft>; // by combination, so typing a new value keeps the other rows
  skipped: string[]; // combinations the shop doesn't sell
};

export const emptyBuild: Build = { options: [], rows: {}, skipped: [] };

// What gets sent to the server.
export const buildBody = ({ options, rows, skipped }: Build) => {
  const parsed = readOptions(options);
  return {
    options: parsed,
    variants: combinations(parsed)
      .filter((values) => !skipped.includes(comboKey(values)))
      .map((values) => variantBody(values, rows[comboKey(values)] ?? emptyVariant)),
  };
};

export default function OptionsBuilder({ build, onChange }: { build: Build; onChange: (build: Build) => void }) {
  const { options, rows, skipped } = build;
  const parsed = readOptions(options);
  const combos = combinations(parsed);
  const tooMany = combos.length > MAX_VARIANTS;

  const setOption = (i: number, changes: Partial<OptionDraft>) =>
    onChange({ ...build, options: options.map((o, j) => (j === i ? { ...o, ...changes } : o)) });

  const copyFirst = () => {
    const first = rows[comboKey(combos[0])] ?? emptyVariant;
    // Everything except the SKU, which must be different on every variant.
    onChange({
      ...build,
      rows: Object.fromEntries(
        combos.map((values, i) => {
          const own = rows[comboKey(values)] ?? emptyVariant;
          return [comboKey(values), i === 0 ? own : { ...first, sku: own.sku }];
        }),
      ),
    });
  };

  return (
    <div className="space-y-4">
      {options.map((option, i) => (
        <div key={i} className="grid items-end gap-2 sm:grid-cols-[12rem_minmax(0,1fr)_auto]">
          <label className="block min-w-0">
            <span className={label}>Option name</span>
            <input value={option.name} onChange={(e) => setOption(i, { name: e.target.value })} required maxLength={30}
              placeholder="e.g. Size" className={field} />
          </label>
          <label className="block min-w-0">
            <span className={label}>Values, separated by commas</span>
            <input value={option.values} onChange={(e) => setOption(i, { values: e.target.value })} required
              placeholder="e.g. S, M, L" className={field} />
          </label>
          <button type="button" className={small}
            onClick={() => onChange({ options: options.filter((_, j) => j !== i), rows: {}, skipped: [] })}>
            Remove
          </button>
        </div>
      ))}
      {options.length < MAX_OPTIONS && (
        <button type="button" className={small}
          onClick={() => onChange({ ...build, options: [...options, { name: '', values: '' }] })}>
          + Add an option (size, colour…)
        </button>
      )}

      <div className="flex flex-wrap items-center justify-between gap-2">
        <h3 className="font-bold">
          {parsed.length ? `Variants (${combos.length - combos.filter((c) => skipped.includes(comboKey(c))).length})` : 'Price and stock'}
        </h3>
        {combos.length > 1 && !tooMany && (
          <button type="button" onClick={copyFirst} className={small}>
            Copy first price and stock to all
          </button>
        )}
      </div>
      {tooMany ? (
        <p role="alert" className="text-sm font-medium text-error">
          That makes {combos.length} combinations. A product can have at most {MAX_VARIANTS}.
        </p>
      ) : (
        <ul className="space-y-3">
          {combos.map((values) => {
            const key = comboKey(values);
            const title = comboTitle(values);
            const off = skipped.includes(key);
            return (
              <li key={key} className="rounded-2xl border border-base-300 p-3">
                {values.length > 0 && (
                  <label className="mb-2 flex items-center gap-2 font-semibold break-all">
                    <input type="checkbox" className="checkbox checkbox-sm checkbox-primary" checked={!off}
                      onChange={() =>
                        onChange({ ...build, skipped: off ? skipped.filter((k) => k !== key) : [...skipped, key] })
                      } />
                    {title}
                  </label>
                )}
                {!off && (
                  <VariantFields name={title} draft={rows[key] ?? emptyVariant}
                    onChange={(draft) => onChange({ ...build, rows: { ...rows, [key]: draft } })} />
                )}
              </li>
            );
          })}
        </ul>
      )}
    </div>
  );
}
