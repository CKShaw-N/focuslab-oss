// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { initialModuleManifests } from "@/modules";

import { getChildModuleAvailability, selectChildHomeModules } from "./selectors";
import type { ChildAudience } from "./types";

const desktopAudience: ChildAudience = {
  age: 8,
  device: "desktop",
  parentAllowedModuleIds: null,
};

describe("child module selectors", () => {
  it("filters by enabled, installed, home visibility and preserves configured order", () => {
    const modules = initialModuleManifests.map((module) =>
      module.id === "arithmetic"
        ? { ...module, enabled: false, status: "installed-disabled" as const }
        : module,
    );

    const selected = selectChildHomeModules(modules, desktopAudience);

    expect(selected.map((item) => item.module.id)).toEqual([
      "schulte-grid",
      "language-learning",
      "flashcards",
      "number-memory",
      "memory-palace",
    ]);
    expect(selected[0]?.featured).toBe(true);
    expect(selected.slice(1).every((item) => !item.featured)).toBe(true);
  });

  it("filters by age, device and parent permission", () => {
    const iphoneAudience: ChildAudience = {
      age: 7,
      device: "iphone",
      parentAllowedModuleIds: ["schulte-grid", "language-learning", "memory-palace"],
    };

    expect(
      selectChildHomeModules(initialModuleManifests, iphoneAudience).map((item) => item.module.id),
    ).toEqual(["schulte-grid", "language-learning"]);
  });

  it("reports the reason direct access is denied", () => {
    const memoryPalace = initialModuleManifests.find((module) => module.id === "memory-palace");
    if (!memoryPalace) throw new Error("Memory palace manifest is missing");

    expect(
      getChildModuleAvailability(memoryPalace, {
        ...desktopAudience,
        device: "iphone",
      }),
    ).toEqual({ accessible: false, reason: "device-restricted" });
    expect(
      getChildModuleAvailability(memoryPalace, {
        ...desktopAudience,
        parentAllowedModuleIds: [],
      }),
    ).toEqual({ accessible: false, reason: "parent-restricted" });
  });
});
