import type { NextConfig } from "next";

import { createSecurityHeaders } from "./src/config/security-headers";

const nextConfig: NextConfig = {
  output: "standalone",
  async headers() {
    return [
      {
        source: "/(.*)",
        headers: [...createSecurityHeaders(process.env.NODE_ENV)],
      },
      {
        source: "/parent/ai-chat",
        headers: [...createSecurityHeaders(process.env.NODE_ENV, true)],
      },
    ];
  },
  reactStrictMode: true,
  turbopack: {
    root: process.cwd(),
  },
};

export default nextConfig;
