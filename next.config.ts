import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  allowedDevOrigins: ["117.17.241.88"],
  cacheComponents: true,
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
