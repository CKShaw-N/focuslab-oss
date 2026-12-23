// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import {
  MODULE_REPOSITORY_SCHEMA_VERSION,
  ModuleRegistry,
  ModuleRegistryError,
  moduleIdSchema,
  moduleMoveSchema,
  moduleRepositoryEnvelopeSchema,
  type ModuleDefinition,
  type ModuleOperationAction,
  type ModuleOperationLog,
  type ModuleRepository,
  type ModuleRepositoryEnvelope,
  type ModuleRepositorySnapshot,
} from "@/module-system";
import { initialModuleManifests } from "@/modules";

export const MODULE_REPOSITORY_STORAGE_KEY = "focuslab.module-repository.v1";

const MAX_OPERATION_LOGS = 200;

export interface LocalStorageModuleRepositoryOptions {
  readonly storage: Storage;
  readonly seedManifests?: unknown;
  readonly now?: () => Date;
  readonly createId?: () => string;
}

interface StoredState {
  readonly envelope: ModuleRepositoryEnvelope;
  readonly recoveredFromInvalidStorage: boolean;
}

interface LogDetails {
  readonly module: ModuleDefinition;
  readonly action: ModuleOperationAction;
  readonly summary: string;
}

function defaultCreateId(): string {
  return globalThis.crypto.randomUUID();
}

export class LocalStorageModuleRepository implements ModuleRepository {
  readonly #storage: Storage;
  readonly #seedModules: readonly ModuleDefinition[];
  readonly #now: () => Date;
  readonly #createId: () => string;

  constructor({
    createId = defaultCreateId,
    now = () => new Date(),
    seedManifests = initialModuleManifests,
    storage,
  }: LocalStorageModuleRepositoryOptions) {
    this.#storage = storage;
    this.#seedModules = new ModuleRegistry(seedManifests).list();
    this.#now = now;
    this.#createId = createId;
  }

  async load(): Promise<ModuleRepositorySnapshot> {
    const state = this.readState();
    return this.toSnapshot(state);
  }

  async setEnabled(moduleId: unknown, enabled: unknown): Promise<ModuleRepositorySnapshot> {
    const state = this.readState();
    const registry = new ModuleRegistry(state.envelope.modules);
    const updated = registry.setEnabled(moduleId, enabled);

    return this.persistMutation(state, registry, {
      action: updated.enabled ? "enabled" : "disabled",
      module: updated,
      summary: updated.enabled ? "启用模块" : "停用模块",
    });
  }

  async setHomeVisible(moduleId: unknown, homeVisible: unknown): Promise<ModuleRepositorySnapshot> {
    const state = this.readState();
    const registry = new ModuleRegistry(state.envelope.modules);
    const updated = registry.setHomeVisible(moduleId, homeVisible);

    return this.persistMutation(state, registry, {
      action: updated.homeVisible ? "home-shown" : "home-hidden",
      module: updated,
      summary: updated.homeVisible ? "显示儿童首页入口" : "隐藏儿童首页入口",
    });
  }

  async moveModule(
    moduleIdInput: unknown,
    directionInput: unknown,
  ): Promise<ModuleRepositorySnapshot> {
    const { direction, moduleId } = moduleMoveSchema.parse({
      direction: directionInput,
      moduleId: moduleIdInput,
    });
    const state = this.readState();
    const registry = new ModuleRegistry(state.envelope.modules);
    const modules = registry.list();
    const currentIndex = modules.findIndex((module) => module.id === moduleId);

    if (currentIndex < 0) {
      throw new ModuleRegistryError("module-not-found", moduleId, `Module not found: ${moduleId}`);
    }

    const targetIndex = direction === "up" ? currentIndex - 1 : currentIndex + 1;
    const current = modules.at(currentIndex);
    const target = modules.at(targetIndex);
    if (!current || !target) return this.toSnapshot(state);

    const reordered = [...modules];
    reordered.splice(currentIndex, 1);
    reordered.splice(targetIndex, 0, current);
    reordered.forEach((module, index) => registry.setOrder(module.id, (index + 1) * 10));

    return this.persistMutation(state, registry, {
      action: "order-changed",
      module: current,
      summary: direction === "up" ? "上移模块排序" : "下移模块排序",
    });
  }

  async uninstall(moduleIdInput: unknown): Promise<ModuleRepositorySnapshot> {
    const moduleId = moduleIdSchema.parse(moduleIdInput);
    const state = this.readState();
    const registry = new ModuleRegistry(state.envelope.modules);
    const updated = registry.uninstall(moduleId);

    return this.persistMutation(state, registry, {
      action: "uninstalled",
      module: updated,
      summary: "卸载模块并保留模块定义与历史数据引用",
    });
  }

  private readState(): StoredState {
    const raw = this.#storage.getItem(MODULE_REPOSITORY_STORAGE_KEY);
    if (raw === null) {
      const envelope = this.createSeedEnvelope();
      this.writeEnvelope(envelope);
      return { envelope, recoveredFromInvalidStorage: false };
    }

    try {
      const parsed: unknown = JSON.parse(raw);
      const result = moduleRepositoryEnvelopeSchema.safeParse(parsed);
      if (result.success) {
        const modules = result.data.modules.map((module) => {
          const seedModule = this.#seedModules.find((candidate) => candidate.id === module.id);
          return {
            ...module,
            settingsRoute: module.settingsRoute ?? seedModule?.settingsRoute,
          };
        });
        const envelope = moduleRepositoryEnvelopeSchema.parse({ ...result.data, modules });
        if (JSON.stringify(envelope) !== JSON.stringify(result.data)) this.writeEnvelope(envelope);
        return { envelope, recoveredFromInvalidStorage: false };
      }
    } catch {
      // Invalid JSON is recovered through the same safe fallback below.
    }

    const envelope = this.createSeedEnvelope();
    this.writeEnvelope(envelope);
    return { envelope, recoveredFromInvalidStorage: true };
  }

  private createSeedEnvelope(): ModuleRepositoryEnvelope {
    return moduleRepositoryEnvelopeSchema.parse({
      schemaVersion: MODULE_REPOSITORY_SCHEMA_VERSION,
      modules: this.#seedModules,
      operationLogs: [],
    });
  }

  private persistMutation(
    state: StoredState,
    registry: ModuleRegistry,
    details: LogDetails,
  ): ModuleRepositorySnapshot {
    const operationLog: ModuleOperationLog = {
      id: this.#createId(),
      moduleId: details.module.id,
      moduleName: details.module.name,
      action: details.action,
      summary: details.summary,
      occurredAt: this.#now().toISOString(),
    };
    const envelope = moduleRepositoryEnvelopeSchema.parse({
      schemaVersion: MODULE_REPOSITORY_SCHEMA_VERSION,
      modules: registry.list(),
      operationLogs: [operationLog, ...state.envelope.operationLogs].slice(0, MAX_OPERATION_LOGS),
    });
    this.writeEnvelope(envelope);
    return this.toSnapshot({ envelope, recoveredFromInvalidStorage: false });
  }

  private writeEnvelope(envelope: ModuleRepositoryEnvelope): void {
    this.#storage.setItem(MODULE_REPOSITORY_STORAGE_KEY, JSON.stringify(envelope));
  }

  private toSnapshot(state: StoredState): ModuleRepositorySnapshot {
    const modules = new ModuleRegistry(state.envelope.modules).list();
    const operationLogs = Object.freeze(
      state.envelope.operationLogs.map((operationLog) => Object.freeze({ ...operationLog })),
    );

    return Object.freeze({
      modules,
      operationLogs,
      recoveredFromInvalidStorage: state.recoveredFromInvalidStorage,
    });
  }
}

export function createBrowserModuleRepository(): ModuleRepository {
  if (typeof window === "undefined") {
    throw new Error("Browser module repository is only available in the browser");
  }

  return new LocalStorageModuleRepository({ storage: window.localStorage });
}
