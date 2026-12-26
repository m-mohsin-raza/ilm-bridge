import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // By default, "next dev" prints what is passed to server functions, also the password on the login page.
  logging: { serverFunctions: false },
  partialPrefetching: true,
  experimental: {
    // Register photos. The default is 1 MB, and Vercel refuses more than 4.5 MB.
    serverActions: { bodySizeLimit: "4mb" },
  },
  async headers() {
    return [
      {
        // Other sites cannot show our pages inside their own, to trick a teacher into clicking.
        source: "/:path*",
        headers: [
          { key: "X-Frame-Options", value: "DENY" },
          { key: "X-Content-Type-Options", value: "nosniff" },
        ],
      },
      {
        // Parent links are private: keep them out of search engines and never pass them on to other sites.
        source: "/:kind(p|n)/:path*",
        headers: [
          { key: "X-Robots-Tag", value: "noindex, nofollow" },
          { key: "Referrer-Policy", value: "no-referrer" },
        ],
      },
    ];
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
