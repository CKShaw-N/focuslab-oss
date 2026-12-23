// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { getChildModuleContentRenderer } from "./module-content-registry";

describe("child module content registry", () => {
  it.each([
    "schulte-grid",
    "flashcards",
    "number-memory",
    "arithmetic",
    "language-learning",
    "memory-palace",
  ])("registers the implemented module %s", (moduleId) => {
    expect(getChildModuleContentRenderer(moduleId)).not.toBeNull();
  });

  it("leaves approved placeholder modules without executable content", () => {
    expect(getChildModuleContentRenderer("future-module")).toBeNull();
  });

  it("rejects unsafe module identifiers", () => {
    expect(() => getChildModuleContentRenderer("../admin")).toThrow();
  });
});
