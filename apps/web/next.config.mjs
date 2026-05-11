/** @type {import('next').NextConfig} */
const nextConfig = {
  reactStrictMode: true,
  // Required for the docker image: produces a self-contained server bundle
  // under .next/standalone so the runtime layer doesn't need the full
  // monorepo / pnpm store.
  output: 'standalone',
  // The listener service is the canonical data backend; let the browser hit
  // it directly (it sets CORS open for hackathon demos), but allow proxying
  // through the Next server when NEXT_PUBLIC_API_URL is unset (dev fallback).
  async rewrites() {
    if (process.env.NEXT_PUBLIC_API_URL) return [];
    return [{ source: '/api/:path*', destination: 'http://localhost:8000/:path*' }];
  },
  experimental: {
    optimizePackageImports: ['@rainbow-me/rainbowkit'],
    // Lets the standalone tracer include workspace packages it can't see
    // through pnpm symlinks (we're a monorepo, not a single-app repo).
    // In Next 14.2 this lives under experimental; promoted to top-level in 15.
    outputFileTracingRoot: new URL('../..', import.meta.url).pathname,
  },
};

export default nextConfig;
