import type { NextConfig } from "next";

// Canonicals, the sitemap, share images and email links are built from NEXT_PUBLIC_SITE_URL. On Vercel, fall back to
// the project's production domain so a deploy never points them at localhost.
const vercelDomain = process.env.VERCEL_PROJECT_PRODUCTION_URL;
const siteUrl = process.env.NEXT_PUBLIC_SITE_URL || (vercelDomain ? `https://${vercelDomain}` : undefined);

const nextConfig: NextConfig = {
  ...(siteUrl && { env: { NEXT_PUBLIC_SITE_URL: siteUrl } }),
  // Lets several dev servers run side by side (NEXT_DIST_DIR=.next-a next dev -p 3001)
  distDir: process.env.NEXT_DIST_DIR || ".next",
  devIndicators: false,
  // Public pages prerender to a static shell; only per-visitor parts (bag, session) stream in.
  cacheComponents: true,
  // Off on purpose: with it on (16.4.2) the router leaves its route prefetches unread, so every page
  // holds ~8 requests open, enough to stall a browser's 6 connections on an HTTP/1.1 host.
  // Rechecked on 16.5.2: 16.5 reworks how the router reads prefetch streams, but the stall did not
  // reproduce locally on 16.4.2 or 16.5.2 (next start + Chromium), so the fix is unconfirmed.
  // Test on the real host before turning it on.
  partialPrefetching: false,
  turbopack: {
    rules: {
      "*.css": {
        loaders: ["@tailwindcss/turbopack"],
        as: "*.css",
      },
    },
  },
  images: {
    remotePatterns: [
      // Admin uploads go to Vercel Blob in production
      { protocol: "https", hostname: "*.public.blob.vercel-storage.com" },
    ],
  },
  serverExternalPackages: ["@libsql/client", "libsql"],
  experimental: {
    // Admin image uploads go through Server Actions
    serverActions: { bodySizeLimit: "10mb" },
  },
};

export default nextConfig;
