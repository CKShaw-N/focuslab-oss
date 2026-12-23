// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { ModuleDefinition, ModuleDevice } from "./types";

export function sortModuleDefinitions(
  definitions: readonly ModuleDefinition[],
): readonly ModuleDefinition[] {
  return [...definitions].sort(
    (left, right) => left.order - right.order || left.id.localeCompare(right.id),
  );
}

export function filterEnabledModules(
  definitions: readonly ModuleDefinition[],
): readonly ModuleDefinition[] {
  return definitions.filter((definition) => definition.enabled);
}

export function filterModulesByAge(
  definitions: readonly ModuleDefinition[],
  age: number,
): readonly ModuleDefinition[] {
  return definitions.filter((definition) => age >= definition.minAge && age <= definition.maxAge);
}

export function filterModulesByDevice(
  definitions: readonly ModuleDefinition[],
  device: ModuleDevice,
): readonly ModuleDefinition[] {
  return definitions.filter((definition) => definition.supportedDevices.includes(device));
}
