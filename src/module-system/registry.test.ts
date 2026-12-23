// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { ZodError } from "zod";
import { describe, expect, it } from "vitest";

import { createInitialModuleRegistry, schulteGridManifest } from "@/modules";

import { ModuleRegistryError } from "./errors";
import { ModuleRegistry } from "./registry";
import type { ModuleDefinition } from "./types";

function createManifest(overrides: Partial<ModuleDefinition> = {}): ModuleDefinition {
  return {
    ...schulteGridManifest,
    id: "test-module",
    name: "Test module",
    route: "/child/modules/test-module",
    removable: true,
    ...overrides,
  };
}

function expectRegistryError(action: () => void, expectedCode: ModuleRegistryError["code"]): void {
  try {
    action();
    expect.fail("Expected ModuleRegistryError");
  } catch (error: unknown) {
    expect(error).toBeInstanceOf(ModuleRegistryError);
    if (error instanceof ModuleRegistryError) {
      expect(error.code).toBe(expectedCode);
    }
  }
}

describe("ModuleRegistry", () => {
  it("registers a valid manifest", () => {
    const registry = new ModuleRegistry();
    const definition = registry.register(createManifest());

    expect(definition.id).toBe("test-module");
    expect(registry.get("test-module")).toBe(definition);
  });

  it("rejects duplicate module IDs", () => {
    const registry = new ModuleRegistry([createManifest()]);

    expectRegistryError(() => registry.register(createManifest()), "duplicate-id");
  });

  it("rejects invalid configuration with Zod", () => {
    const registry = new ModuleRegistry();

    expect(() => registry.register({ ...createManifest(), route: "relative/path" })).toThrow(
      ZodError,
    );
  });

  it("hydrates a safe icon path for a legacy persisted manifest", () => {
    const legacyManifest = { ...createManifest(), iconAsset: undefined };
    const registry = new ModuleRegistry([legacyManifest]);

    expect(registry.get("test-module")?.iconAsset).toBe("/assets/modules/test-module.png");
  });

  it("validates public mutation inputs with Zod", () => {
    const registry = new ModuleRegistry([createManifest()]);

    expect(() => registry.setEnabled("Invalid ID", false)).toThrow(ZodError);
    expect(() => registry.setEnabled("test-module", "false")).toThrow(ZodError);
    expect(() => registry.uninstall("../test-module")).toThrow(ZodError);
  });

  it("enables and disables installed modules", () => {
    const registry = new ModuleRegistry([createManifest()]);

    const disabled = registry.setEnabled("test-module", false);
    expect(disabled).toMatchObject({ enabled: false, status: "installed-disabled" });
    expect(registry.query({ enabled: true })).toHaveLength(0);

    const enabled = registry.setEnabled("test-module", true);
    expect(enabled).toMatchObject({ enabled: true, status: "installed-active" });
    expect(registry.query({ enabled: true }).map((module) => module.id)).toEqual(["test-module"]);
  });

  it("sorts by order and then by module ID", () => {
    const registry = new ModuleRegistry([
      createManifest({ id: "module-z", route: "/child/modules/module-z", order: 20 }),
      createManifest({ id: "module-b", route: "/child/modules/module-b", order: 10 }),
      createManifest({ id: "module-a", route: "/child/modules/module-a", order: 10 }),
    ]);

    expect(registry.list().map((module) => module.id)).toEqual([
      "module-a",
      "module-b",
      "module-z",
    ]);
  });

  it("filters modules by inclusive age range", () => {
    const registry = new ModuleRegistry([
      createManifest({ id: "young", route: "/child/modules/young", minAge: 5, maxAge: 8 }),
      createManifest({ id: "older", route: "/child/modules/older", minAge: 9, maxAge: 16 }),
    ]);

    expect(registry.query({ age: 8 }).map((module) => module.id)).toEqual(["young"]);
    expect(registry.query({ age: 9 }).map((module) => module.id)).toEqual(["older"]);
  });

  it("filters modules by supported device", () => {
    const registry = new ModuleRegistry([
      createManifest({
        id: "tablet-only",
        route: "/child/modules/tablet-only",
        supportedDevices: ["ipad"],
      }),
      createManifest({
        id: "desktop-only",
        route: "/child/modules/desktop-only",
        supportedDevices: ["desktop"],
      }),
    ]);

    expect(registry.query({ device: "ipad" }).map((module) => module.id)).toEqual(["tablet-only"]);
  });

  it("does not uninstall a core module", () => {
    const registry = createInitialModuleRegistry();

    expectRegistryError(() => registry.uninstall("schulte-grid"), "module-not-removable");
    expect(registry.get("schulte-grid")?.status).toBe("installed-active");
  });

  it("retains an uninstalled module definition for historical references", () => {
    const registry = createInitialModuleRegistry();

    const uninstalled = registry.uninstall("arithmetic");

    expect(uninstalled).toMatchObject({
      id: "arithmetic",
      enabled: false,
      homeVisible: false,
      status: "uninstalled",
    });
    expect(registry.has("arithmetic")).toBe(true);
    expectRegistryError(() => registry.setEnabled("arithmetic", true), "invalid-status-transition");
  });

  it("registers a batch atomically when a later ID is duplicated", () => {
    const registry = new ModuleRegistry();
    const first = createManifest({ id: "first", route: "/child/modules/first" });

    expectRegistryError(() => registry.registerMany([first, first]), "duplicate-id");
    expect(registry.list()).toHaveLength(0);
  });
});
