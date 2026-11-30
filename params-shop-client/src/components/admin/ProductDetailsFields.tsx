'use client';
// The product-level fields, shared by "new product" and "edit product".
import { useMyData } from '@/components/orders/useMyData';
import { categoryRows } from '@/lib/adminCategories';
import type { DetailsDraft } from '@/lib/adminProducts';
import type { AdminCategory } from '@/types/category';
import { field, label } from './formStyles';
import ProductPictures from './ProductPictures';

type Props = {
  draft: DetailsDraft;
  onChange: React.Dispatch<React.SetStateAction<DetailsDraft>>;
  onUploading: (uploading: boolean) => void; // the form shouldn't be saved while a picture is on its way
};

export default function ProductDetailsFields({ draft, onChange, onUploading }: Props) {
  const { value } = useMyData<AdminCategory[]>('/categories/all');
  const rows = typeof value === 'object' && value ? categoryRows(value.data) : [];
  // Built on the LATEST draft: an upload finishes later, after other fields may have changed.
  const set = (changes: Partial<DetailsDraft>) => onChange((current) => ({ ...current, ...changes }));

  return (
    <div className="space-y-3">
      <label className="block">
        <span className={label}>Name</span>
        <input value={draft.name} onChange={(e) => set({ name: e.target.value })} required minLength={2} maxLength={120}
          className={field} />
      </label>
      <label className="block">
        <span className={label}>Description</span>
        <textarea value={draft.description} onChange={(e) => set({ description: e.target.value })} required minLength={10}
          maxLength={5000} rows={4} className="textarea w-full rounded-2xl border-base-300 bg-base-100 text-base" />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block min-w-0">
          <span className={label}>Category</span>
          <select value={draft.category} onChange={(e) => set({ category: e.target.value })} required
            className="select w-full rounded-full border-base-300 bg-base-100 text-base">
            <option value="" disabled>
              {value === null ? 'Loading…' : rows.length ? 'Choose a category' : 'No categories available'}
            </option>
            {rows.map(({ category, path, hiddenByParent }) => (
              <option key={category._id} value={category._id}>
                {path}
                {(!category.isActive || hiddenByParent) && ' (hidden)'}
              </option>
            ))}
          </select>
        </label>
        <label className="block min-w-0">
          <span className={label}>Brand (optional)</span>
          <input value={draft.brand} onChange={(e) => set({ brand: e.target.value })} maxLength={60} className={field} />
        </label>
      </div>
      <label className="block">
        <span className={label}>Search words (optional, separated by commas)</span>
        <input value={draft.tags} onChange={(e) => set({ tags: e.target.value })} className={field} />
      </label>
      <ProductPictures images={draft.images} onChange={onChange} onUploading={onUploading} />
      <div className="flex flex-wrap gap-x-6 gap-y-2">
        <label className="flex items-center gap-2">
          <input type="checkbox" className="toggle toggle-primary" checked={draft.isActive}
            onChange={(e) => set({ isActive: e.target.checked })} />
          Visible to customers
        </label>
        <label className="flex items-center gap-2">
          <input type="checkbox" className="toggle toggle-primary" checked={draft.isFeatured}
            onChange={(e) => set({ isFeatured: e.target.checked })} />
          Featured on the home page
        </label>
      </div>
    </div>
  );
}
