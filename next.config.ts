import type { NextConfig } from "next";

// Public address for links people share (waitlist referrals, invites, challenges).
// APP_URL wins; on Vercel it falls back to the production domain, so links copied on a
// preview deployment still point at the real site. Empty means "use the current address".
const SITE_URL = (
  process.env.APP_URL ||
  (process.env.VERCEL_PROJECT_PRODUCTION_URL ? `https://${process.env.VERCEL_PROJECT_PRODUCTION_URL}` : '')
).replace(/\/+$/, '');

const nextConfig: NextConfig = {
  env: { NEXT_PUBLIC_SITE_URL: SITE_URL },
  cacheComponents: true,
  partialPrefetching: true,
  experimental: {
    // Room for one proof screenshot (capped at 3 MB in uploadProof) plus form fields.
    serverActions: { bodySizeLimit: '4mb' },
  },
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
