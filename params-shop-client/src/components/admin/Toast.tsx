// The answer to the last action. Floats above the page (and the tab bar), because the button just
// pressed may be far down.
export type Message = { text: string; isError: boolean } | null;

export default function Toast({ message, onClose }: { message: Message; onClose: () => void }) {
  if (!message) return null;
  return (
    <div role={message.isError ? 'alert' : 'status'}
      className={`swap-in material fixed inset-x-3 bottom-[calc(5rem+env(safe-area-inset-bottom))] z-40 mx-auto flex max-w-xl items-center gap-3 rounded-2xl border py-2 pr-2 pl-4 text-sm font-medium shadow-xl lg:bottom-4 ${message.isError ? 'border-error text-error' : 'border-success'}`}>
      <span className="min-w-0 flex-1 break-words">{message.text}</span>
      <button type="button" onClick={onClose} className="press btn btn-ghost btn-sm btn-circle tap" aria-label="Close message">
        ✕
      </button>
    </div>
  );
}
