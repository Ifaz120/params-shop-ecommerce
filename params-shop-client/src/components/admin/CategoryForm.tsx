'use client';
// Add or edit one category.
import { useState } from 'react';
import { parentChoices } from '@/lib/adminCategories';
import { ApiError } from '@/lib/api';
import { authFetch } from '@/lib/session';
import type { AdminCategory } from '@/types/category';
import UploadButton from './UploadButton';

type Props = {
  all: AdminCategory[];
  category: AdminCategory | null; // null = new
  parentId?: string; // preselected for "Add sub-category"
  onSaved: (message: string) => Promise<void>;
  onCancel: () => void;
};

const field = 'input w-full rounded-full border-base-300 bg-base-100 text-base';
const label = 'mb-1.5 block text-sm font-semibold';

export default function CategoryForm({ all, category, parentId = '', onSaved, onCancel }: Props) {
  const [name, setName] = useState(category?.name ?? '');
  const [parent, setParent] = useState(category ? (category.parent?._id ?? '') : parentId);
  const [description, setDescription] = useState(category?.description ?? '');
  const [image, setImage] = useState(category?.image ?? '');
  const [busy, setBusy] = useState(false);
  const [uploading, setUploading] = useState(false);
  const [problem, setProblem] = useState('');

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    setBusy(true);
    setProblem('');
    const body = {
      name: name.trim(),
      parent: parent || null,
      description: description.trim(),
      // New: leave out an empty picture. Editing: "" removes it.
      image: image.trim() || (category ? '' : undefined),
    };
    try {
      await authFetch(category ? `/categories/${category._id}` : '/categories', {
        method: category ? 'PATCH' : 'POST',
        body,
      });
      await onSaved(category ? `${body.name} saved.` : `${body.name} added.`);
    } catch (error) {
      const refused = error instanceof ApiError && error.status > 0 && error.status < 500;
      setProblem(refused ? (error.errorSources[0]?.message ?? error.message) : 'Cannot reach the server. Please try again.');
      setBusy(false);
    }
  };

  return (
    <form onSubmit={submit} aria-label={category ? `Edit ${category.name}` : 'New category'}
      className="space-y-3 rounded-3xl border border-base-300 bg-base-200 p-4 sm:p-5">
      <h2 className="font-bold">{category ? `Edit ${category.name}` : 'New category'}</h2>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block min-w-0">
          <span className={label}>Name</span>
          <input value={name} onChange={(e) => setName(e.target.value)} required minLength={2} maxLength={60} autoFocus
            className={field} />
        </label>
        <label className="block min-w-0">
          <span className={label}>Inside</span>
          <select value={parent} onChange={(e) => setParent(e.target.value)}
            className="select w-full rounded-full border-base-300 bg-base-100 text-base">
            <option value="">Nothing (top level)</option>
            {parentChoices(all, category).map((row) => (
              <option key={row.category._id} value={row.category._id}>
                {row.path}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="block">
        <span className={label}>Description (optional)</span>
        <input value={description} onChange={(e) => setDescription(e.target.value)} maxLength={500} className={field} />
      </label>
      <div className="space-y-2">
        <span className={label}>Picture (optional)</span>
        <div className="flex flex-wrap items-center gap-2">
          <UploadButton text={image ? 'Replace picture' : 'Upload picture'} onUploaded={([url]) => setImage(url)}
            onUploading={setUploading} />
          {image && (
            <button type="button" onClick={() => setImage('')} className="press btn btn-sm rounded-full border-base-300 bg-base-100">
              Remove
            </button>
          )}
        </div>
        <input type="url" value={image} onChange={(e) => setImage(e.target.value)} placeholder="or paste a link: https://…"
          aria-label="Picture link" className={field} />
      </div>
      {category && name.trim() !== category.name && (
        <p className="text-sm text-base-content/70">Renaming also changes the page address, so old links to it stop working.</p>
      )}
      {problem && (
        <p role="alert" className="text-sm font-medium text-error">
          {problem}
        </p>
      )}
      <div className="flex flex-wrap gap-2">
        <button type="submit" disabled={busy || uploading} className="press btn btn-primary rounded-full">
          {busy && <span className="loading loading-spinner loading-sm" />}
          {category ? 'Save changes' : 'Add category'}
        </button>
        <button type="button" onClick={onCancel} disabled={busy} className="press btn rounded-full border-base-300 bg-base-100">
          Cancel
        </button>
      </div>
    </form>
  );
}
