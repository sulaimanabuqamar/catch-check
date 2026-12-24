import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  /* config options here */
  cacheComponents: true,
  // the pitch deck (scripts/presentation.mjs) and who says what on stage
  redirects: async () => [
    { source: "/presentation", destination: "/presentation/deck.html", permanent: false },
    { source: "/scripts", destination: "/scripts/index.html", permanent: false },
    { source: "/script", destination: "/scripts/index.html", permanent: false },
  ],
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
