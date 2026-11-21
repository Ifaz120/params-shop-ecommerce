// HOME PAGE (placeholder). The real home page with featured products and
// categories is the next step; this one just proves the layout works.
import Link from 'next/link';
import { siteConfig } from '@/config/site';

export default function HomePage() {
  return (
    <section className="hero rounded-box bg-base-200 py-16">
      <div className="hero-content text-center">
        <div className="max-w-md">
          <h1 className="text-4xl font-bold sm:text-5xl">Welcome to {siteConfig.name}</h1>
          <p className="py-6 text-base-content/70">{siteConfig.description}</p>
          <Link href="/products" className="btn btn-primary">
            Start shopping
          </Link>
        </div>
      </div>
    </section>
  );
}
