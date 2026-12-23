// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { ModuleRegistry, type ModuleDefinition } from "@/module-system";

import { childAudienceSchema } from "./schemas";
import type { ChildAudience, ChildModuleAvailability, ChildModuleCardModel } from "./types";

export function getChildModuleAvailability(
  module: ModuleDefinition,
  audienceInput: unknown,
): ChildModuleAvailability {
  const audience = childAudienceSchema.parse(audienceInput);

  if (!module.enabled) return { accessible: false, reason: "disabled" };
  if (module.status !== "installed-active") {
    return { accessible: false, reason: "not-installed" };
  }
  if (audience.age < module.minAge || audience.age > module.maxAge) {
    return { accessible: false, reason: "age-restricted" };
  }
  if (!module.supportedDevices.includes(audience.device)) {
    return { accessible: false, reason: "device-restricted" };
  }
  if (
    audience.parentAllowedModuleIds !== null &&
    !audience.parentAllowedModuleIds.includes(module.id)
  ) {
    return { accessible: false, reason: "parent-restricted" };
  }

  return { accessible: true, reason: "available" };
}

export function selectChildHomeModules(
  definitionsInput: unknown,
  audienceInput: unknown,
): readonly ChildModuleCardModel[] {
  const audience: ChildAudience = childAudienceSchema.parse(audienceInput);
  const definitions = new ModuleRegistry(definitionsInput).list();
  const visible = definitions.filter(
    (module) => module.homeVisible && getChildModuleAvailability(module, audience).accessible,
  );

  return Object.freeze(
    visible.map((module, index) => Object.freeze({ module, featured: index === 0 })),
  );
}
