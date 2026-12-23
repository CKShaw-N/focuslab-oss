// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { fileURLToPath } from "node:url";
import { defineConfig } from "vitest/config";

// Deliberately no dotenv import and no DATABASE_URL fallback.
export default defineConfig({
  resolve: { alias: { "@": fileURLToPath(new URL("./src", import.meta.url)) } },
  test: {
    environment: "node",
    fileParallelism: false,
    include: ["src/database/ai-quota.integration.ts"],
    testTimeout: 30000,
    hookTimeout: 30000,
  },
});
