'use client';
// ONE place that answers "did that work?" for the whole app (shop and admin):
//   const toast = useToast();      toast.success('Saved'); toast.error('Could not save');
//   const confirm = useConfirm();  if (await confirm({ title: 'Delete it?', danger: true })) ...
// Toasts float at the top of the screen (under the navbar), so the answer is seen wherever the button was.
// Mounted once in the root layout, so a toast started just before a page change survives it.
import Link from 'next/link';
import {
  createContext, useCallback, useContext, useEffect, useId, useMemo, useRef, useState, type ReactNode,
} from 'react';

type Tone = 'success' | 'error' | 'info';
type Action = { label: string; href?: string; onClick?: () => void };
type Options = { action?: Action; duration?: number }; // duration in ms; 0 = stays until closed
type Item = { id: number; tone: Tone; text: string; action?: Action; duration: number };

type ToastApi = {
  success: (text: string, options?: Options) => void;
  error: (text: string, options?: Options) => void;
  info: (text: string, options?: Options) => void;
  dismiss: (id?: number) => void;
};

export type ConfirmOptions = {
  title: string;
  text?: string;
  confirmLabel?: string;
  cancelLabel?: string;
  danger?: boolean; // red button, and the safe button gets the focus
};

const ToastContext = createContext<ToastApi | null>(null);
const ConfirmContext = createContext<((options: ConfirmOptions) => Promise<boolean>) | null>(null);

const MAX_VISIBLE = 3;
const DEFAULT_MS: Record<Tone, number> = { success: 4000, info: 5000, error: 7000 };

const icons: Record<Tone, string> = {
  success: 'M5 13l4 4L19 7',
  error: 'M12 8v5m0 3.5v.01M10.3 3.9L2.4 18a2 2 0 001.7 3h15.8a2 2 0 001.7-3L13.7 3.9a2 2 0 00-3.4 0z',
  info: 'M12 11v5m0-8.5v.01M12 21a9 9 0 100-18 9 9 0 000 18z',
};
const colours: Record<Tone, string> = {
  success: 'border-success text-success',
  error: 'border-error text-error',
  info: 'border-info text-info',
};

export default function FeedbackProvider({ children }: { children: ReactNode }) {
  const [items, setItems] = useState<Item[]>([]);
  const next = useRef(0);

  const dismiss = useCallback((id?: number) => setItems((now) => (id === undefined ? [] : now.filter((i) => i.id !== id))), []);

  const toast = useMemo<ToastApi>(() => {
    const add = (tone: Tone) => (text: string, options: Options = {}) =>
      setItems((now) => {
        // the same message again replaces the old one (and restarts its timer) instead of piling up
        const rest = now.filter((i) => !(i.tone === tone && i.text === text));
        const item: Item = { id: ++next.current, tone, text, action: options.action, duration: options.duration ?? DEFAULT_MS[tone] };
        return [...rest, item].slice(-MAX_VISIBLE);
      });
    return { success: add('success'), error: add('error'), info: add('info'), dismiss };
  }, [dismiss]);

  // ---- confirm dialog (a native <dialog>: focus trap, Escape and the backdrop come for free) ----
  const dialog = useRef<HTMLDialogElement>(null);
  const cancelButton = useRef<HTMLButtonElement>(null);
  const confirmButton = useRef<HTMLButtonElement>(null);
  const answer = useRef<((ok: boolean) => void) | null>(null);
  const [asked, setAsked] = useState<ConfirmOptions | null>(null);
  const titleId = useId();

  const confirm = useCallback((options: ConfirmOptions) => {
    answer.current?.(false); // a second question closes the first one
    setAsked(options);
    return new Promise<boolean>((resolve) => {
      answer.current = resolve;
    });
  }, []);

  useEffect(() => {
    if (!asked) return;
    const element = dialog.current;
    if (element && !element.open) element.showModal();
    (asked.danger ? cancelButton : confirmButton).current?.focus();
  }, [asked]);

  const finish = (ok: boolean) => {
    answer.current?.(ok);
    answer.current = null;
    dialog.current?.close();
    setAsked(null);
  };

  // ---- connection lost / back ----
  useEffect(() => {
    const off = () => toast.error('You are offline. Changes can’t be saved until you reconnect.', { duration: 0 });
    const on = () => {
      toast.dismiss();
      toast.success('You are back online.');
    };
    window.addEventListener('offline', off);
    window.addEventListener('online', on);
    return () => {
      window.removeEventListener('offline', off);
      window.removeEventListener('online', on);
    };
  }, [toast]);

  return (
    <ToastContext value={toast}>
      <ConfirmContext value={confirm}>
        {children}

        <div className="pointer-events-none fixed inset-x-0 top-[calc(env(safe-area-inset-top)+4rem)] z-[60] flex flex-col items-center gap-2 px-3 print:hidden"
          aria-label="Notifications">
          {items.map((item) => (
            <ToastCard key={item.id} item={item} dismiss={dismiss} />
          ))}
        </div>

        <dialog ref={dialog} onCancel={(e) => { e.preventDefault(); finish(false); }} onClick={(e) => e.target === dialog.current && finish(false)}
          aria-labelledby={titleId} className="modal modal-bottom sm:modal-middle">
          {asked && (
            <div className="modal-box rounded-t-3xl pb-[calc(1.5rem+env(safe-area-inset-bottom))] sm:rounded-3xl">
              <h2 id={titleId} className="font-display text-xl font-bold">{asked.title}</h2>
              {asked.text && <p className="mt-2 text-base-content/80">{asked.text}</p>}
              <div className="mt-6 flex flex-col-reverse gap-2 sm:flex-row sm:justify-end">
                <button ref={cancelButton} type="button" onClick={() => finish(false)}
                  className="press btn rounded-full border-base-300 bg-base-100">
                  {asked.cancelLabel ?? 'Cancel'}
                </button>
                <button ref={confirmButton} type="button" onClick={() => finish(true)}
                  className={`press btn rounded-full ${asked.danger ? 'btn-error' : 'btn-primary'}`}>
                  {asked.confirmLabel ?? 'Confirm'}
                </button>
              </div>
            </div>
          )}
        </dialog>
      </ConfirmContext>
    </ToastContext>
  );
}

function ToastCard({ item, dismiss }: { item: Item; dismiss: (id: number) => void }) {
  const [paused, setPaused] = useState(false);
  const onClose = useCallback(() => dismiss(item.id), [dismiss, item.id]);
  // The timer restarts when the toast is re-sent (new id) and waits while the pointer or focus is on it.
  useEffect(() => {
    if (paused || item.duration === 0) return;
    const timer = setTimeout(onClose, item.duration);
    return () => clearTimeout(timer);
  }, [paused, item.duration, onClose]);

  const { action } = item;
  const actionClass = 'press link tap inline-flex shrink-0 items-center px-1 text-sm font-bold text-base-content';
  return (
    <div role={item.tone === 'error' ? 'alert' : 'status'}
      onPointerEnter={() => setPaused(true)} onPointerLeave={() => setPaused(false)}
      onFocus={() => setPaused(true)} onBlur={() => setPaused(false)}
      className={`toast-in material pointer-events-auto flex w-full max-w-md items-center gap-3 rounded-2xl border py-2.5 pr-2 pl-4 text-sm font-medium shadow-xl ${colours[item.tone]}`}>
      <svg viewBox="0 0 24 24" className="size-5 shrink-0" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round"
        strokeLinejoin="round" aria-hidden="true">
        <path d={icons[item.tone]} />
      </svg>
      <span className="min-w-0 flex-1 break-words text-base-content">{item.text}</span>
      {action?.href && (
        <Link href={action.href} onClick={onClose} className={actionClass}>{action.label}</Link>
      )}
      {action?.onClick && (
        <button type="button" className={actionClass}
          onClick={() => {
            action.onClick?.();
            onClose();
          }}>
          {action.label}
        </button>
      )}
      <button type="button" onClick={onClose} className="press btn btn-ghost btn-sm btn-circle tap text-base-content" aria-label="Close message">
        ✕
      </button>
    </div>
  );
}

export function useToast() {
  const toast = useContext(ToastContext);
  if (!toast) throw new Error('useToast must be used inside <FeedbackProvider>');
  return toast;
}

export function useConfirm() {
  const confirm = useContext(ConfirmContext);
  if (!confirm) throw new Error('useConfirm must be used inside <FeedbackProvider>');
  return confirm;
}
