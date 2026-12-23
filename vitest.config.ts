// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { fileURLToPath } from "node:url";

import { defineConfig } from "vitest/config";

export default defineConfig({
  resolve: {
    alias: {
      "@": fileURLToPath(new URL("./src", import.meta.url)),
    },
  },
  test: {
    coverage: {
      provider: "v8",
      reporter: ["text", "json-summary", "html"],
      include: ["src/**/*.{ts,tsx}"],
      exclude: [
        "src/generated/**",
        "src/**/*.test.{ts,tsx}",
        "src/**/*.integration.ts",
        "src/tests/**",
        "src/**/*.d.ts",
        "src/app/**/{page,layout,loading,not-found,error}.tsx",
        "src/components/layout/**",
        "src/components/navigation/**",
        "src/config/navigation.ts",
        "src/lib/breakpoints.ts",
        "src/database/local-data-migration-service.ts",
        "src/database/prisma-client.ts",
        "src/services/modules/postgresql-module-repository.ts",
        "src/services/parent-controls/postgresql-parent-control-repository.ts",
      ],
      thresholds: {
        branches: 65,
        functions: 75,
        lines: 80,
        statements: 80,
      },
    },
    environment: "jsdom",
    globals: true,
    setupFiles: ["./src/tests/setup.ts"],
    include: ["src/**/*.test.{ts,tsx}"],
    css: true,
  },
});
