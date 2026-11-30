import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // Proxy /api/* to the Express server so the browser only ever talks to this domain
  // (the refresh-token cookie stays first-party). API_ORIGIN = server origin, no path.
  async rewrites() {
    return [
      {
        source: "/api/:path*",
        destination: `${process.env.API_ORIGIN ?? "http://localhost:5000"}/api/:path*`,
      },
    ];
  },
  // Photo hosts that next/image may resize + convert (smaller, faster images).
  // Any other host still works, it just isn't optimised (see ProductArt).
  images: {
    remotePatterns: [
      { protocol: "https", hostname: "images.unsplash.com", pathname: "/**" },
      { protocol: "https", hostname: "res.cloudinary.com", pathname: "/**" }, // admin uploads
    ],
  },
  partialPrefetching: true,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
};

export default nextConfig;
