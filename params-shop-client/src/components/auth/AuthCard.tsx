// The card both login pages sit in, with the messages above the content.
import Reveal from '@/components/ui/Reveal';
import type { ReactNode } from 'react';

type Props = { title: string; lead: string; loggedOut: boolean; problem: string; children: ReactNode };

export default function AuthCard({ title, lead, loggedOut, problem, children }: Props) {
  return (
    <Reveal from="zoom" className="mx-auto max-w-md rounded-3xl bg-base-200 px-5 py-7 sm:px-8 sm:py-8">
      <h1 className="font-display text-3xl font-bold tracking-tight">{title}</h1>
      <p className="mt-1 mb-6 text-base-content/70">{lead}</p>

      {loggedOut && !problem && (
        <p role="status" className="mb-4 rounded-2xl bg-base-100 px-4 py-3 text-sm">
          You have been logged out.
        </p>
      )}
      {problem && (
        <p className="alert alert-error alert-outline mb-4 rounded-2xl text-sm font-medium">
          {problem}
        </p>
      )}
      {children}
    </Reveal>
  );
}
