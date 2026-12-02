// Shown for any URL that has no page (and later when we call notFound(),
// e.g. for a product slug that doesn't exist). It renders inside the root layout.
import Link from 'next/link';
import Reveal from '@/components/ui/Reveal';

export default function NotFound() {
  return (
    <Reveal as="section" from="zoom" className="flex flex-col items-center gap-4 py-24 text-center">
      <p className="font-display text-6xl font-bold text-primary">404</p>
      <h1 className="font-display text-2xl font-bold">Page not found</h1>
      <p className="text-base-content/70">The page you are looking for doesn&apos;t exist (yet).</p>
      <Link href="/" className="press btn btn-primary tap rounded-full">
        Back to home
      </Link>
    </Reveal>
  );
}
