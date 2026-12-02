// Shared layout for the Privacy and Terms pages: a readable column with a title, a date and sections.
import Reveal from '@/components/ui/Reveal';
import type { ReactNode } from 'react';

export function LegalPage({ title, updated, children }: { title: string; updated: string; children: ReactNode }) {
  return (
    <article className="mx-auto max-w-2xl space-y-8 py-4">
      <Reveal as="header" from="left" className="space-y-2">
        <h1 className="font-display text-3xl font-bold sm:text-4xl">{title}</h1>
        <p className="text-sm text-base-content/60">Last updated: {updated}</p>
      </Reveal>
      {children}
    </article>
  );
}

export function LegalSection({ title, children }: { title: string; children: ReactNode }) {
  return (
    <Reveal as="section" className="space-y-3 leading-relaxed text-base-content/80 [&_a]:link [&_a]:link-primary [&_ul]:list-disc [&_ul]:space-y-1.5 [&_ul]:pl-5">
      <h2 className="font-display text-xl font-bold text-base-content">{title}</h2>
      {children}
    </Reveal>
  );
}
