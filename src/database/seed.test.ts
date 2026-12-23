// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import type { ModuleRepository } from "@/module-system";
import { createInitialModuleRegistry } from "@/modules";

import { seedDatabase } from "./seed";

function createSeedRepository(
  modules = createInitialModuleRegistry().list(),
): Pick<ModuleRepository, "load"> {
  return {
    load: () =>
      Promise.resolve({
        modules,
        operationLogs: [],
        recoveredFromInvalidStorage: false,
      }),
  };
}

describe("database seed", () => {
  it("reports the validated module catalog", async () => {
    await expect(seedDatabase(createSeedRepository())).resolves.toEqual({
      activeModules: 6,
      configuredModules: 6,
    });
  });

  it("fails when the persistent catalog omits a required module", async () => {
    const incomplete = createInitialModuleRegistry()
      .list()
      .filter((module) => module.id !== "arithmetic");

    await expect(seedDatabase(createSeedRepository(incomplete))).rejects.toThrow(
      "Database seed is missing modules: arithmetic",
    );
  });
});
