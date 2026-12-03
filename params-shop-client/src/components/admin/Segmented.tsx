'use client';
// A joined set of buttons where exactly one is on (sales period, chart measure).
// Look: a base-300/50 track; the chosen option sits on a base-200 pill with a soft shadow. The pill is ONE element that
// slides to the chosen option (a CSS translate, 250ms --ease-out-strong; it just jumps with reduced motion), so the
// buttons themselves stay transparent. Each option gets an equal share of the width.
import type { CSSProperties } from 'react';

type Props<T extends string | number> = {
  label: string; // what the group is, for screen readers
  options: readonly { value: T; label: string }[];
  value: T;
  onChange: (value: T) => void;
};

export default function Segmented<T extends string | number>({ label, options, value, onChange }: Props<T>) {
  const index = Math.max(0, options.findIndex((o) => o.value === value));
  return (
    <div role="group" aria-label={label} className="relative isolate grid auto-cols-fr grid-flow-col rounded-full bg-base-300/50 p-0.5"
      style={{ '--count': options.length } as CSSProperties}>
      <span aria-hidden="true"
        className="absolute inset-y-0.5 left-0.5 -z-10 w-[calc((100%-0.25rem)/var(--count))] rounded-full bg-base-200 shadow-sm transition-transform duration-250 ease-(--ease-out-strong) motion-reduce:transition-none"
        style={{ transform: `translateX(${index * 100}%)` }} />
      {options.map((option) => (
        <button key={option.value} type="button" onClick={() => onChange(option.value)} aria-pressed={option.value === value}
          className="press tap h-8 cursor-pointer rounded-full px-3 text-xs font-semibold whitespace-nowrap text-base-content/70 aria-pressed:text-base-content">
          {option.label}
        </button>
      ))}
    </div>
  );
}
