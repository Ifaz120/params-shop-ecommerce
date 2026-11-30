'use client';
// A panel that rises from the bottom on a phone (a centred card on a wide screen). Built on <dialog>,
// so focus stays inside, Escape closes it and the page behind can't be pressed.
import { useLayoutEffect, useRef } from 'react';

type Props = { open: boolean; label: string; onClose: () => void; children: React.ReactNode };

export default function Sheet({ open, label, onClose, children }: Props) {
  const ref = useRef<HTMLDialogElement>(null);

  useLayoutEffect(() => {
    const dialog = ref.current;
    if (open && !dialog?.open) dialog?.showModal();
    if (!open) dialog?.close();
  }, [open]);
  // Next.js keeps a left page alive: never come back to an open sheet.
  useLayoutEffect(() => {
    const dialog = ref.current;
    return () => dialog?.close();
  }, []);

  return (
    <dialog ref={ref} aria-label={label} className="sheet p-4 pb-[calc(1rem+env(safe-area-inset-bottom))]" onClose={onClose}
      // a press on the dimmed area behind the sheet closes it
      onClick={(event) => event.target === event.currentTarget && onClose()}>
      <div aria-hidden="true" className="mx-auto mb-3 h-1.5 w-10 rounded-full bg-base-300 lg:hidden" />
      {children}
    </dialog>
  );
}
