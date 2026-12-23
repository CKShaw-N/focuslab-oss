// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { ZodError } from "zod";
import { beforeEach, describe, expect, it } from "vitest";

import { ModuleRegistryError, moduleRepositoryEnvelopeSchema } from "@/module-system";

import {
  LocalStorageModuleRepository,
  MODULE_REPOSITORY_STORAGE_KEY,
} from "./local-storage-module-repository";

function createRepository(): LocalStorageModuleRepository {
  return new LocalStorageModuleRepository({
    createId: () => "operation-1",
    now: () => new Date("2026-07-15T08:00:00.000Z"),
    storage: localStorage,
  });
}

describe("LocalStorageModuleRepository", () => {
  beforeEach(() => {
    localStorage.clear();
  });

  it("loads the six validated seed modules", async () => {
    const snapshot = await createRepository().load();

    expect(snapshot.modules).toHaveLength(6);
    expect(snapshot.recoveredFromInvalidStorage).toBe(false);
    expect(() =>
      moduleRepositoryEnvelopeSchema.parse(
        JSON.parse(localStorage.getItem(MODULE_REPOSITORY_STORAGE_KEY) ?? "null") as unknown,
      ),
    ).not.toThrow();
  });

  it("persists module state across repository instances", async () => {
    const firstRepository = createRepository();
    await firstRepository.setEnabled("arithmetic", false);
    await firstRepository.setHomeVisible("arithmetic", false);

    const refreshedSnapshot = await createRepository().load();
    const arithmetic = refreshedSnapshot.modules.find((module) => module.id === "arithmetic");

    expect(arithmetic).toMatchObject({ enabled: false, homeVisible: false });
    expect(refreshedSnapshot.operationLogs.map((log) => log.action)).toEqual([
      "home-hidden",
      "disabled",
    ]);
  });

  it("hydrates a newly published settings route into legacy persisted modules", async () => {
    await createRepository().load();
    const envelope = moduleRepositoryEnvelopeSchema.parse(
      JSON.parse(localStorage.getItem(MODULE_REPOSITORY_STORAGE_KEY) ?? "null") as unknown,
    );
    const modules = envelope.modules.map((module) => {
      const { settingsRoute, ...legacyModule } = module;
      void settingsRoute;
      return legacyModule;
    });
    localStorage.setItem(MODULE_REPOSITORY_STORAGE_KEY, JSON.stringify({ ...envelope, modules }));

    const snapshot = await createRepository().load();
    expect(snapshot.modules.find((module) => module.id === "schulte-grid")?.settingsRoute).toBe(
      "/admin/modules/schulte-grid",
    );
  });

  it("recovers from invalid persisted configuration", async () => {
    localStorage.setItem(
      MODULE_REPOSITORY_STORAGE_KEY,
      JSON.stringify({ schemaVersion: 1, modules: [{ id: "invalid" }], operationLogs: [] }),
    );

    const snapshot = await createRepository().load();

    expect(snapshot.recoveredFromInvalidStorage).toBe(true);
    expect(snapshot.modules).toHaveLength(6);
    expect(() =>
      moduleRepositoryEnvelopeSchema.parse(
        JSON.parse(localStorage.getItem(MODULE_REPOSITORY_STORAGE_KEY) ?? "null") as unknown,
      ),
    ).not.toThrow();
  });

  it("rejects invalid mutation input without changing storage", async () => {
    const repository = createRepository();
    await repository.load();
    const before = localStorage.getItem(MODULE_REPOSITORY_STORAGE_KEY);

    await expect(repository.setEnabled("Invalid ID", false)).rejects.toBeInstanceOf(ZodError);
    await expect(repository.setEnabled("arithmetic", "false")).rejects.toBeInstanceOf(ZodError);
    expect(localStorage.getItem(MODULE_REPOSITORY_STORAGE_KEY)).toBe(before);
  });

  it("moves modules and persists the new order", async () => {
    const repository = createRepository();
    const moved = await repository.moveModule("flashcards", "up");

    expect(moved.modules.slice(0, 3).map((module) => module.id)).toEqual([
      "schulte-grid",
      "flashcards",
      "language-learning",
    ]);

    const refreshed = await createRepository().load();
    expect(refreshed.modules.slice(0, 3).map((module) => module.id)).toEqual([
      "schulte-grid",
      "flashcards",
      "language-learning",
    ]);
  });

  it("refuses to uninstall a core module", async () => {
    const repository = createRepository();

    await expect(repository.uninstall("schulte-grid")).rejects.toMatchObject({
      code: "module-not-removable",
    } satisfies Partial<ModuleRegistryError>);
  });

  it("keeps an uninstalled module definition", async () => {
    const snapshot = await createRepository().uninstall("flashcards");

    expect(snapshot.modules.find((module) => module.id === "flashcards")).toMatchObject({
      enabled: false,
      homeVisible: false,
      status: "uninstalled",
    });
    expect(snapshot.operationLogs[0]?.action).toBe("uninstalled");
  });
});
