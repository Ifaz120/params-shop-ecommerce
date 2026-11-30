// A small soft label. The words always say it; the colour only helps.
type Tone = 'good' | 'warn' | 'bad' | 'quiet';

const COLOUR: Record<Tone, string> = {
  good: 'var(--dot-delivered)',
  warn: 'var(--dot-pending)',
  bad: 'var(--color-error)',
  quiet: 'var(--dot-closed)',
};

export default function Pill({ tone = 'quiet', children }: { tone?: Tone; children: React.ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs leading-none font-semibold whitespace-nowrap"
      style={{ backgroundColor: `color-mix(in oklab, ${COLOUR[tone]} 16%, transparent)` }}>
      <span aria-hidden="true" className="size-1.5 rounded-full" style={{ backgroundColor: COLOUR[tone] }} />
      {children}
    </span>
  );
}
