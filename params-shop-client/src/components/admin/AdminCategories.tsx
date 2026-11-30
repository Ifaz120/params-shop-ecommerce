'use client';
// /admin/categories: the whole category tree on one page — add, edit, move, hide/show, delete.
import Image from 'next/image';
import { useLayoutEffect, useState } from 'react';
import StatusMessage from '@/components/checkout/StatusMessage';
import { useMyData } from '@/components/orders/useMyData';
import { categoryRows, MAX_CATEGORY_DEPTH, type CategoryRow } from '@/lib/adminCategories';
import { ApiError } from '@/lib/api';
import { authFetch } from '@/lib/session';
import type { AdminCategory } from '@/types/category';
import CategoryForm from './CategoryForm';

// What is open right now: only one thing at a time.
type Open = { kind: 'add'; parentId?: string } | { kind: 'edit' | 'delete'; id: string } | null;
type Message = { text: string; isError: boolean } | null;

const small = 'press btn btn-sm rounded-full border-base-300 bg-base-100';
const indent = ['', 'ml-4 sm:ml-10', 'ml-8 sm:ml-20']; // by depth

export default function AdminCategories() {
  const { value, reload, replace } = useMyData<AdminCategory[]>('/categories/all');
  const [open, setOpen] = useState<Open>(null);
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);

  // Next.js keeps a left page alive: start clean next time.
  useLayoutEffect(
    () => () => {
      setOpen(null);
      setMessage(null);
    },
    [],
  );

  if (value === null) return <div className="skeleton h-96 rounded-3xl" role="status" aria-label="Loading categories" />;
  if (value === 'failed' || value === 'missing') {
    return (
      <StatusMessage title="We couldn’t load the categories" text="Check your connection and try again.">
        <button type="button" onClick={reload} className="press btn btn-primary rounded-full">
          Try again
        </button>
      </StatusMessage>
    );
  }

  const all = value.data;
  const rows = categoryRows(all);

  // After any change, load the tree again: a move or a hide affects other rows too.
  const done = async (text: string, isError = false) => {
    try {
      replace((await authFetch<AdminCategory[]>('/categories/all')).data);
    } catch {
      reload();
    }
    setOpen(null);
    setMessage({ text, isError });
  };

  const change = async (path: string, options: { method: string; body?: object }, success: string) => {
    setBusy(true);
    setMessage(null);
    try {
      await authFetch(path, options);
      await done(success);
    } catch (error) {
      const refused = error instanceof ApiError && error.status > 0 && error.status < 500;
      await done(refused ? error.message : 'Cannot reach the server. Please try again.', true);
    } finally {
      setBusy(false);
    }
  };

  const start = (next: Open) => {
    setOpen(next);
    setMessage(null);
  };

  const row = ({ category, path, hiddenByParent }: CategoryRow) => {
    const { _id: id, name, depth, isActive, image } = category;

    if (open?.kind === 'edit' && open.id === id) {
      return (
        <li key={id}>
          <CategoryForm all={all} category={category} onSaved={done} onCancel={() => setOpen(null)} />
        </li>
      );
    }

    return (
      <li key={id} className={indent[depth - 1]}>
        <div className="flex flex-wrap items-center gap-x-4 gap-y-3 rounded-3xl bg-base-200 p-3 break-words sm:px-4">
          <div className="flex min-w-0 flex-1 basis-44 items-center gap-3">
            <div className="relative size-12 shrink-0 overflow-hidden rounded-xl bg-base-300">
              {/* unoptimized: the link may point at any website. */}
              {image && <Image src={image} alt="" fill unoptimized className="object-cover" />}
            </div>
            <div className="min-w-0">
              <p className="font-semibold">{name}</p>
              {depth > 1 && <p className="text-xs text-base-content/60">{path}</p>}
              {(!isActive || hiddenByParent) && (
                <span className="badge badge-sm badge-neutral mt-1 h-auto py-0.5">{isActive ? 'Hidden by parent' : 'Hidden'}</span>
              )}
            </div>
          </div>

          {open?.kind === 'delete' && open.id === id ? (
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-sm font-medium">Delete {name} for good?</span>
              <button type="button" disabled={busy} onClick={() => change(`/categories/${id}`, { method: 'DELETE' }, `${name} deleted.`)}
                className="press btn btn-sm btn-error rounded-full">
                Yes, delete
              </button>
              <button type="button" disabled={busy} onClick={() => setOpen(null)} className={small}>
                Keep it
              </button>
            </div>
          ) : (
            <div className="flex flex-wrap gap-2">
              {depth < MAX_CATEGORY_DEPTH && (
                <button type="button" onClick={() => start({ kind: 'add', parentId: id })} className={small}
                  aria-label={`Add a sub-category to ${name}`}>
                  + Sub
                </button>
              )}
              <button type="button" onClick={() => start({ kind: 'edit', id })} className={small} aria-label={`Edit ${name}`}>
                Edit
              </button>
              <button type="button" disabled={busy} className={small} aria-label={`${isActive ? 'Hide' : 'Show'} ${name}`}
                onClick={() =>
                  change(`/categories/${id}`, { method: 'PATCH', body: { isActive: !isActive } },
                    isActive ? `${name} and everything inside it is now hidden from customers.` : `${name} is no longer hidden.`)
                }>
                {isActive ? 'Hide' : 'Show'}
              </button>
              <button type="button" onClick={() => start({ kind: 'delete', id })} className={`${small} text-error`}
                aria-label={`Delete ${name}`}>
                Delete
              </button>
            </div>
          )}
        </div>
      </li>
    );
  };

  return (
    <>
      <div className="mb-4 flex flex-wrap items-center justify-between gap-3">
        <h1 className="font-display text-3xl font-bold tracking-tight sm:text-4xl">Categories</h1>
        <button type="button" onClick={() => start({ kind: 'add' })} className="press btn btn-sm btn-primary rounded-full">
          Add category
        </button>
      </div>

      {message && (
        <p role={message.isError ? 'alert' : 'status'}
          className={`mb-4 rounded-2xl border px-4 py-3 text-sm font-medium ${message.isError ? 'border-error text-error' : 'border-success'}`}>
          {message.text}
        </p>
      )}

      {open?.kind === 'add' && (
        <div className="mb-4">
          {/* key: switching from one "+ Sub" to another starts a fresh form. */}
          <CategoryForm key={open.parentId ?? 'top'} all={all} category={null} parentId={open.parentId}
            onSaved={done} onCancel={() => setOpen(null)} />
        </div>
      )}

      {rows.length ? (
        <ul className="space-y-2">{rows.map(row)}</ul>
      ) : (
        <p className="rounded-3xl bg-base-200 px-6 py-12 text-center text-base-content/70">No categories yet. Add your first one.</p>
      )}
    </>
  );
}
