'use client';
// /admin/categories: the whole category tree on one page. Each row has one "⋯" button that opens a
// sheet with its actions (add inside, edit, hide/show, delete), so rows stay calm and hard to mis-tap.
import Image from 'next/image';
import { useLayoutEffect, useState } from 'react';
import StatusMessage from '@/components/checkout/StatusMessage';
import { useMyData } from '@/components/orders/useMyData';
import { categoryRows, MAX_CATEGORY_DEPTH } from '@/lib/adminCategories';
import { ApiError } from '@/lib/api';
import { authFetch } from '@/lib/session';
import type { AdminCategory } from '@/types/category';
import AdminHeader from './AdminHeader';
import CategoryForm from './CategoryForm';
import { list, primary, secondary, thumb } from './formStyles';
import { MoreIcon, PlusIcon } from './icons';
import Pill from './Pill';
import Sheet from './Sheet';
import Toast, { type Message } from './Toast';

// What the sheet shows. It is kept while the sheet slides away, so it doesn't empty on the way out.
type View =
  | { kind: 'add'; parentId?: string }
  | { kind: 'actions' | 'edit' | 'delete'; id: string };

const indent = ['', 'pl-9 sm:pl-12', 'pl-15 sm:pl-20']; // by depth
const action = 'press flex min-h-14 w-full cursor-pointer items-center rounded-2xl px-4 text-left font-medium hover:bg-base-300/50';

export default function AdminCategories() {
  const { value, reload, replace } = useMyData<AdminCategory[]>('/categories/all');
  const [view, setView] = useState<View | null>(null);
  const [shown, setShown] = useState(false);
  const [opened, setOpened] = useState(0); // a new key each time, so forms start fresh
  const [message, setMessage] = useState<Message>(null);
  const [busy, setBusy] = useState(false);

  // Next.js keeps a left page alive: start clean next time.
  useLayoutEffect(
    () => () => {
      setShown(false);
      setMessage(null);
    },
    [],
  );

  if (value === null) return <div className="skeleton h-96 rounded-3xl" role="status" aria-label="Loading categories" />;
  if (value === 'failed' || value === 'missing') {
    return (
      <StatusMessage title="We couldn’t load the categories" text="Check your connection and try again.">
        <button type="button" onClick={reload} className={primary}>
          Try again
        </button>
      </StatusMessage>
    );
  }

  const all = value.data;
  const rows = categoryRows(all);
  const chosen = view && 'id' in view ? rows.find((r) => r.category._id === view.id) : undefined;

  const open = (next: View) => {
    setView(next);
    setShown(true);
    setOpened((n) => n + 1);
    setMessage(null);
  };
  const close = () => setShown(false);

  // After any change, load the tree again: a move or a hide affects other rows too.
  const done = async (text: string, isError = false) => {
    try {
      replace((await authFetch<AdminCategory[]>('/categories/all')).data);
    } catch {
      reload();
    }
    close();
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

  const sheetContent = () => {
    if (!view) return null;
    if (view.kind === 'add') {
      return <CategoryForm key={opened} all={all} category={null} parentId={view.parentId} onSaved={done} onCancel={close} />;
    }
    if (!chosen) return null; // it was just deleted
    const { _id: id, name, depth, isActive } = chosen.category;
    if (view.kind === 'edit') {
      return <CategoryForm key={opened} all={all} category={chosen.category} onSaved={done} onCancel={close} />;
    }
    if (view.kind === 'delete') {
      return (
        <>
          <h2 className="mb-1 font-display text-lg font-bold break-words">Delete {name} for good?</h2>
          <p className="mb-4 text-sm text-base-content/70">This can’t be undone.</p>
          <div className="flex gap-2">
            <button type="button" disabled={busy} onClick={() => setView({ kind: 'actions', id })} className={`${secondary} flex-1`}>
              Keep it
            </button>
            <button type="button" disabled={busy} onClick={() => change(`/categories/${id}`, { method: 'DELETE' }, `${name} deleted.`)}
              className="press btn btn-error h-12 flex-1 rounded-full">
              Yes, delete
            </button>
          </div>
        </>
      );
    }
    return (
      <>
        <h2 className="mb-2 px-4 font-display text-lg font-bold break-words">{name}</h2>
        <button type="button" className={action} onClick={() => open({ kind: 'edit', id })}>
          Edit
        </button>
        {depth < MAX_CATEGORY_DEPTH && (
          <button type="button" className={action} onClick={() => open({ kind: 'add', parentId: id })}>
            Add a sub-category
          </button>
        )}
        <button type="button" disabled={busy} className={action}
          onClick={() =>
            change(`/categories/${id}`, { method: 'PATCH', body: { isActive: !isActive } },
              isActive ? `${name} and everything inside it is now hidden from customers.` : `${name} is no longer hidden.`)
          }>
          {isActive ? 'Hide from customers' : 'Show to customers'}
        </button>
        <button type="button" className={`${action} text-error`} onClick={() => setView({ kind: 'delete', id })}>
          Delete
        </button>
        <button type="button" onClick={close} className={`${secondary} mt-2 w-full`}>
          Close
        </button>
      </>
    );
  };

  return (
    <>
      <AdminHeader title="Categories" subtitle={`${rows.length} in the shop’s menu`}>
        <button type="button" onClick={() => open({ kind: 'add' })} className={primary}>
          <PlusIcon />
          <span>
            Add<span className="sr-only sm:not-sr-only"> category</span>
          </span>
        </button>
      </AdminHeader>

      {rows.length ? (
        <ul className={list}>
          {rows.map(({ category, path, hiddenByParent }) => {
            const { _id: id, name, depth, isActive, image } = category;
            const inside = all.filter((c) => c.parent?._id === id).length;
            return (
              <li key={id} className={indent[depth - 1]}>
                <button type="button" onClick={() => open({ kind: 'actions', id })} aria-haspopup="dialog" aria-label={`Actions for ${path}`}
                  className={`flex w-full cursor-pointer items-center gap-3 p-3 text-left break-words transition-colors hover:bg-base-300/30 active:bg-base-300/50 ${depth > 1 ? 'pl-0 sm:pl-0' : ''}`}>
                  <span className={depth > 1 ? `${thumb} !size-11` : thumb}>
                    {/* unoptimized: the link may point at any website. */}
                    {image && <Image src={image} alt="" fill unoptimized className="object-cover" />}
                  </span>
                  <span className="min-w-0 flex-1">
                    <span className="block font-semibold">{name}</span>
                    {inside > 0 && (
                      <span className="block text-sm text-base-content/60">
                        {inside} {inside === 1 ? 'sub-category' : 'sub-categories'}
                      </span>
                    )}
                    {(!isActive || hiddenByParent) && <Pill>{isActive ? 'Hidden by parent' : 'Hidden'}</Pill>}
                  </span>
                  <span className="flex size-10 shrink-0 items-center justify-center rounded-full bg-base-300/50">
                    <MoreIcon />
                  </span>
                </button>
              </li>
            );
          })}
        </ul>
      ) : (
        <p className="surface px-6 py-12 text-center text-base-content/70">No categories yet. Add your first one.</p>
      )}

      <Sheet open={shown} label={chosen ? chosen.category.name : 'New category'} onClose={close}>
        {sheetContent()}
      </Sheet>
      <Toast message={message} onClose={() => setMessage(null)} />
    </>
  );
}
