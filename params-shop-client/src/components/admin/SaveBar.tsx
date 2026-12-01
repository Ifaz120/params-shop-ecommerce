// A form's buttons, kept within reach at the bottom of the screen while the form is scrolled.
export default function SaveBar({ children }: { children: React.ReactNode }) {
  return (
    <div className="material sticky bottom-[calc(4.5rem+env(safe-area-inset-bottom))] z-20 flex flex-wrap items-center gap-2 rounded-full border border-base-300/70 p-2 shadow-lg empty:hidden lg:bottom-4">
      {children}
    </div>
  );
}
