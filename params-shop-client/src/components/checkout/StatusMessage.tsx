// A centred message card with one action, used by the checkout screens.
import Reveal from '@/components/ui/Reveal';
import type { ReactNode } from 'react';

export default function StatusMessage({ title, text, children }: { title: string; text: string; children?: ReactNode }) {
  return (
    <Reveal from="zoom" className="rounded-3xl bg-base-200 px-6 py-12 text-center">
      <h1 className="font-display text-2xl font-bold">{title}</h1>
      <p className="mt-1 mb-5 text-base-content/70">{text}</p>
      {children}
    </Reveal>
  );
}
