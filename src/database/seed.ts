// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

import type { ModuleRepository } from "@/module-system";
import { initialModuleManifests } from "@/modules";

export const databaseSeedResultSchema = z
  .object({
    activeModules: z.number().int().nonnegative(),
    configuredModules: z.number().int().nonnegative(),
  })
  .strict();

export type DatabaseSeedResult = z.infer<typeof databaseSeedResultSchema>;

export async function seedDatabase(
  moduleRepository: Pick<ModuleRepository, "load">,
): Promise<DatabaseSeedResult> {
  const snapshot = await moduleRepository.load();
  const expectedModuleIds = new Set<string>(initialModuleManifests.map((module) => module.id));
  const configuredModules = snapshot.modules.filter((module) => expectedModuleIds.has(module.id));
  const missingModuleIds = initialModuleManifests
    .filter((module) => !configuredModules.some((candidate) => candidate.id === module.id))
    .map((module) => module.id);

  if (missingModuleIds.length > 0) {
    throw new Error(`Database seed is missing modules: ${missingModuleIds.join(", ")}`);
  }

  return databaseSeedResultSchema.parse({
    activeModules: configuredModules.filter((module) => module.enabled).length,
    configuredModules: configuredModules.length,
  });
}
