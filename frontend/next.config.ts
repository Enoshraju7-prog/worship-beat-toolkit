import path from "node:path";
import type { NextConfig } from "next";

const repo = path.join(import.meta.dirname, "..");

const config: NextConfig = {
  poweredByHeader: false,
  // the website sends the beat engine to a fresh machine for every song, so its files belong to the start route
  outputFileTracingRoot: repo,
  turbopack: { root: repo },
  outputFileTracingIncludes: { "/api/start": ["../backend/app/**/*"] },
  async headers() {
    return [{
      source: "/(.*)",
      headers: [
        { key: "X-Content-Type-Options", value: "nosniff" },
        { key: "X-Frame-Options", value: "DENY" },
        { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
      ],
    }];
  },
};
export default config;
