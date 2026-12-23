// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { moduleManifestListSchema } from "@/module-system";

import { createInitialModuleRegistry, initialModuleManifests } from "./catalog";

describe("initial module catalog", () => {
  it("contains exactly the six planned module manifests", () => {
    expect(initialModuleManifests.map((module) => module.id)).toEqual([
      "schulte-grid",
      "language-learning",
      "flashcards",
      "number-memory",
      "arithmetic",
      "memory-palace",
    ]);
  });

  it("passes runtime manifest validation", () => {
    expect(moduleManifestListSchema.parse(initialModuleManifests)).toHaveLength(6);
  });

  it("creates a registry without sharing mutable state", () => {
    const firstRegistry = createInitialModuleRegistry();
    const secondRegistry = createInitialModuleRegistry();

    firstRegistry.setEnabled("language-learning", false);

    expect(firstRegistry.get("language-learning")?.enabled).toBe(false);
    expect(secondRegistry.get("language-learning")?.enabled).toBe(true);
  });
});
