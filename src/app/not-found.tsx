// Shown for any URL that has no page (and later when we call notFound(),
// e.g. for a product slug that doesn't exist). It renders inside the root layout.
import Link from 'next/link';

export default function NotFound() {
  return (
    <section className="flex flex-col items-center gap-4 py-24 text-center">
      <p className="text-6xl font-bold text-primary">404</p>
      <h1 className="text-2xl font-semibold">Page not found</h1>
      <p className="text-base-content/70">The page you are looking for doesn&apos;t exist (yet).</p>
      <Link href="/" className="btn btn-primary">
        Back to home
      </Link>
    </section>
  );
}
