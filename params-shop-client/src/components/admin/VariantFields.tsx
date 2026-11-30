// SKU, price, sale price and stock of one variant.
import type { VariantDraft } from '@/lib/adminProducts';
import { field } from './formStyles';

type Props = { name: string; draft: VariantDraft; onChange: (draft: VariantDraft) => void };

const money = { type: 'number', min: 0, step: 1, inputMode: 'numeric' } as const;

export default function VariantFields({ name, draft, onChange }: Props) {
  const input = (key: keyof VariantDraft, text: string, props: React.InputHTMLAttributes<HTMLInputElement>) => (
    <label className="block min-w-0">
      <span className="mb-1 block text-xs font-semibold text-base-content/70">{text}</span>
      <input {...props} value={draft[key]} onChange={(e) => onChange({ ...draft, [key]: e.target.value })}
        aria-label={`${text}, ${name}`} className={field} />
    </label>
  );

  return (
    <div className="grid grid-cols-2 gap-2 sm:grid-cols-4">
      {input('price', 'Price ৳', { ...money, required: true })}
      {input('discountPrice', 'Sale price ৳', { ...money, placeholder: 'none' })}
      {input('stock', 'Stock', { ...money, required: true })}
      {input('sku', 'SKU', { maxLength: 60, placeholder: 'optional' })}
    </div>
  );
}
