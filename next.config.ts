// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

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
  async rewrites() {
    return [{ source: "/.well-known/assetlinks.json", destination: "/api/android-asset-links" }];
  },
  reactStrictMode: true,
  turbopack: {
    root: process.cwd(),
  },
};

export default nextConfig;
