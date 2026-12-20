import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  cacheComponents: true,
  partialPrefetching: true,
  serverExternalPackages: ["mongoose"],
  async redirects() {
    // Setup used to be four tabs; it is now one page.
    return [{ source: "/projects/:id/setup/:step(team|timeline|deliverables)", destination: "/projects/:id/setup", permanent: false }];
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
