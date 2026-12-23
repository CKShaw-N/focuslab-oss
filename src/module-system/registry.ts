// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { ModuleRegistryError } from "./errors";
import {
  moduleEnablementSchema,
  moduleIdSchema,
  moduleManifestListSchema,
  moduleManifestSchema,
  moduleOrderSchema,
  moduleQuerySchema,
  moduleVisibilitySchema,
} from "./schemas";
import {
  filterEnabledModules,
  filterModulesByAge,
  filterModulesByDevice,
  sortModuleDefinitions,
} from "./selectors";
import type { ModuleManifest } from "./schemas";
import type { ModuleDefinition } from "./types";

function freezeDefinition(manifest: ModuleManifest | ModuleDefinition): ModuleDefinition {
  return Object.freeze({
    ...manifest,
    iconAsset: manifest.iconAsset ?? `/assets/modules/${manifest.id}.png`,
    supportedDevices: Object.freeze([...manifest.supportedDevices]),
    permissions: Object.freeze([...manifest.permissions]),
  });
}

export class ModuleRegistry {
  readonly #definitions = new Map<string, ModuleDefinition>();

  constructor(initialManifests: unknown = []) {
    this.registerMany(initialManifests);
  }

  register(input: unknown): ModuleDefinition {
    const manifest = moduleManifestSchema.parse(input);
    this.assertUniqueId(manifest.id);

    const definition = freezeDefinition(manifest);
    this.#definitions.set(definition.id, definition);
    return definition;
  }

  registerMany(input: unknown): readonly ModuleDefinition[] {
    const manifests = moduleManifestListSchema.parse(input);
    const ids = new Set(this.#definitions.keys());

    for (const manifest of manifests) {
      if (ids.has(manifest.id)) {
        throw new ModuleRegistryError(
          "duplicate-id",
          manifest.id,
          `Module ID is already registered: ${manifest.id}`,
        );
      }
      ids.add(manifest.id);
    }

    const definitions = manifests.map((manifest) => freezeDefinition(manifest));
    for (const definition of definitions) {
      this.#definitions.set(definition.id, definition);
    }

    return Object.freeze(definitions);
  }

  has(input: unknown): boolean {
    const moduleId = moduleIdSchema.parse(input);
    return this.#definitions.has(moduleId);
  }

  get(input: unknown): ModuleDefinition | undefined {
    const moduleId = moduleIdSchema.parse(input);
    return this.#definitions.get(moduleId);
  }

  list(): readonly ModuleDefinition[] {
    return Object.freeze(sortModuleDefinitions([...this.#definitions.values()]));
  }

  query(input: unknown = {}): readonly ModuleDefinition[] {
    const query = moduleQuerySchema.parse(input);
    let definitions: readonly ModuleDefinition[] = [...this.#definitions.values()];

    if (query.enabled === true) definitions = filterEnabledModules(definitions);
    if (query.enabled === false) {
      definitions = definitions.filter((definition) => !definition.enabled);
    }
    if (query.age !== undefined) definitions = filterModulesByAge(definitions, query.age);
    if (query.device !== undefined) {
      definitions = filterModulesByDevice(definitions, query.device);
    }
    if (query.category !== undefined) {
      definitions = definitions.filter((definition) => definition.category === query.category);
    }
    if (query.status !== undefined) {
      definitions = definitions.filter((definition) => definition.status === query.status);
    }

    return Object.freeze(sortModuleDefinitions(definitions));
  }

  setEnabled(moduleIdInput: unknown, enabledInput: unknown): ModuleDefinition {
    const { moduleId, enabled } = moduleEnablementSchema.parse({
      moduleId: moduleIdInput,
      enabled: enabledInput,
    });
    const current = this.getRequired(moduleId);
    if (current.status !== "installed-active" && current.status !== "installed-disabled") {
      throw new ModuleRegistryError(
        "invalid-status-transition",
        moduleId,
        `Module status ${current.status} does not allow enablement changes`,
      );
    }

    const nextStatus = enabled ? "installed-active" : "installed-disabled";
    if (current.enabled === enabled && current.status === nextStatus) return current;

    const updated = freezeDefinition({
      ...current,
      enabled,
      status: nextStatus,
    });
    this.#definitions.set(moduleId, updated);
    return updated;
  }

  setHomeVisible(moduleIdInput: unknown, homeVisibleInput: unknown): ModuleDefinition {
    const { homeVisible, moduleId } = moduleVisibilitySchema.parse({
      homeVisible: homeVisibleInput,
      moduleId: moduleIdInput,
    });
    const current = this.getRequired(moduleId);
    if (current.status === "uninstalled" && homeVisible) {
      throw new ModuleRegistryError(
        "invalid-status-transition",
        moduleId,
        "An uninstalled module cannot appear on the home page",
      );
    }
    if (current.homeVisible === homeVisible) return current;

    const updated = freezeDefinition({ ...current, homeVisible });
    this.#definitions.set(moduleId, updated);
    return updated;
  }

  setOrder(moduleIdInput: unknown, orderInput: unknown): ModuleDefinition {
    const { moduleId, order } = moduleOrderSchema.parse({
      moduleId: moduleIdInput,
      order: orderInput,
    });
    const current = this.getRequired(moduleId);
    if (current.order === order) return current;

    const updated = freezeDefinition({ ...current, order });
    this.#definitions.set(moduleId, updated);
    return updated;
  }

  uninstall(input: unknown): ModuleDefinition {
    const moduleId = moduleIdSchema.parse(input);
    const current = this.getRequired(moduleId);
    if (!current.removable) {
      throw new ModuleRegistryError(
        "module-not-removable",
        moduleId,
        `Core module cannot be uninstalled: ${moduleId}`,
      );
    }
    if (current.status === "uninstalled") return current;

    const updated = freezeDefinition({
      ...current,
      enabled: false,
      homeVisible: false,
      status: "uninstalled",
    });
    this.#definitions.set(moduleId, updated);
    return updated;
  }

  private assertUniqueId(moduleId: string): void {
    if (this.#definitions.has(moduleId)) {
      throw new ModuleRegistryError(
        "duplicate-id",
        moduleId,
        `Module ID is already registered: ${moduleId}`,
      );
    }
  }

  private getRequired(moduleId: string): ModuleDefinition {
    const definition = this.#definitions.get(moduleId);
    if (!definition) {
      throw new ModuleRegistryError("module-not-found", moduleId, `Module not found: ${moduleId}`);
    }
    return definition;
  }
}
