'use client';
// Picking several rows of an admin list and acting on all of them at once.
// "Select" turns the rows from links into checkboxes. The picks belong to one page of one filter:
// change page, filter or search and they are gone, so nothing off screen is ever changed.
import Link from 'next/link';
import { useState, type ReactNode } from 'react';
import { small } from './formStyles';
import SaveBar from './SaveBar';

export function useSelection(view: string) {
  const [state, setState] = useState<{ view: string; ids: string[] } | null>(null);
  const current = state?.view === view ? state : null;
  const ids = current?.ids ?? [];
  return {
    selecting: current !== null,
    ids,
    start: () => setState({ view, ids: [] }),
    stop: () => setState(null),
    set: (next: string[]) => setState({ view, ids: next }),
    toggle: (id: string) => setState({ view, ids: ids.includes(id) ? ids.filter((x) => x !== id) : [...ids, id] }),
  };
}
type Selection = ReturnType<typeof useSelection>;

// The line above the list: "Select", or while selecting "Select all" and "Done".
type ToolbarProps = { selection: Selection; all: string[]; hint?: string; onStart: () => void };

// onStart: the page closes its last message, which floats where the action bar is about to appear.
export function SelectToolbar({ selection, all, hint, onStart }: ToolbarProps) {
  return (
    <div className="my-2 flex flex-wrap items-center justify-end gap-2">
      {selection.selecting ? (
        <>
          {hint && <p className="mr-auto px-1 text-sm text-base-content/60">{hint}</p>}
          <button type="button" className={`${small} tap`} onClick={() => selection.set(selection.ids.length === all.length ? [] : all)}>
            {selection.ids.length === all.length ? 'Select none' : 'Select all'}
          </button>
          <button type="button" className={`${small} tap`} onClick={selection.stop}>Done</button>
        </>
      ) : (
        <button type="button" className={`${small} tap`} onClick={() => {
          onStart();
          selection.start();
        }}>
          Select
        </button>
      )}
    </div>
  );
}

type RowProps = {
  selection: Selection;
  id: string;
  href: string;
  className: string;
  name: string; // what the checkbox is called, for screen readers
  disabled?: boolean;
  children: ReactNode;
};

export function SelectableRow({ selection, id, href, className, name, disabled, children }: RowProps) {
  if (!selection.selecting) return <Link href={href} className={className}>{children}</Link>;
  return (
    <label className={`${className} ${disabled ? 'opacity-45' : 'cursor-pointer'}`}>
      <input type="checkbox" className="checkbox checkbox-primary" aria-label={`Select ${name}`} disabled={disabled}
        checked={selection.ids.includes(id)} onChange={() => selection.toggle(id)} />
      {children}
    </label>
  );
}

// Stays at the bottom of the screen with the actions, once something is picked.
export function BulkBar({ count, children }: { count: number; children: ReactNode }) {
  if (!count) return null;
  return (
    <SaveBar>
      <span className="mr-auto pl-3 text-sm font-semibold">{count} selected</span>
      {children}
    </SaveBar>
  );
}
