'use client';
// Phones: the filters slide up from the bottom. A native <dialog> (daisyUI "modal") gives us
// Escape to close and keeps keyboard focus inside while it is open.
import { useEffect, useLayoutEffect, useRef, type ReactNode } from 'react';

type Props = { activeCount: number; children: ReactNode; footer: ReactNode };

export default function FilterSheet({ activeCount, children, footer }: Props) {
  const dialog = useRef<HTMLDialogElement>(null);
  const close = () => dialog.current?.close();

  // Next.js keeps a page alive (hidden) after you leave it, so close the sheet on the way out.
  useLayoutEffect(() => {
    const element = dialog.current;
    return () => element?.close();
  }, []);

  // Turning a tablet or widening the window brings the sidebar back: the sheet is no longer needed.
  useEffect(() => {
    const wide = window.matchMedia('(min-width: 56rem)');
    const onChange = () => wide.matches && close();
    wide.addEventListener('change', onChange);
    return () => wide.removeEventListener('change', onChange);
  }, []);

  return (
    <>
      <button type="button" onClick={() => dialog.current?.showModal()}
        className="press btn btn-lg w-full rounded-full border-base-300 bg-base-200 text-base">
        Filters{activeCount > 0 && ` (${activeCount})`}
      </button>

      <dialog ref={dialog} className="modal modal-bottom" aria-label="Filters">
        <div className="modal-box flex max-h-[85dvh] flex-col overflow-hidden bg-base-100 p-0">
          <div className="flex items-center justify-between border-b border-base-300 px-5 py-3">
            <h2 className="font-bold">Filters</h2>
            <button type="button" onClick={close} className="press btn btn-ghost btn-sm tap rounded-full">
              Close
            </button>
          </div>
          <div className="min-h-0 overflow-y-auto overscroll-contain px-5 py-4">{children}</div>
          <div className="flex gap-3 border-t border-base-300 px-5 pt-4 pb-[calc(1rem+env(safe-area-inset-bottom))] max-[22rem]:gap-2 max-[22rem]:px-3">
            {footer}
            <form method="dialog" className="flex-1">
              <button className="press btn btn-accent w-full rounded-full whitespace-nowrap">Show results</button>
            </form>
          </div>
        </div>
        {/* tapping outside the sheet closes it */}
        <form method="dialog" className="modal-backdrop">
          <button>close</button>
        </form>
      </dialog>
    </>
  );
}
