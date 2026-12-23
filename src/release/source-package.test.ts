// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { calculateSha256, isReleaseSourceFile, selectReleaseSourceFiles } from "./source-package";

describe("source release package", () => {
  it("excludes secrets, dependencies, build output, and temporary files", () => {
    expect(
      selectReleaseSourceFiles([
        "src/app/page.tsx",
        "src/app/page.tsx",
        ".env",
        ".env.local",
        ".env.example",
        "docker.env",
        "docker.env.example",
        "node_modules/zod/index.js",
        "outputs/release.tar.gz",
        "tmp/design.png",
        ".next/server/app.js",
      ]),
    ).toEqual([".env.example", "docker.env.example", "src/app/page.tsx"]);
  });

  it("rejects absolute and parent-traversal paths", () => {
    expect(() => isReleaseSourceFile("../.env")).toThrow();
    expect(() => isReleaseSourceFile("C:\\secret.txt")).toThrow();
  });

  it("creates the expected SHA256 digest", () => {
    expect(calculateSha256(new TextEncoder().encode("FocusLab"))).toBe(
      "3eb49f69e745b9c0fb0d97a67d193c206fde0e9bb9e4a85c92a4efcfacc4c016",
    );
  });
});
