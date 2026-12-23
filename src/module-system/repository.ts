// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { ModuleDefinition } from "./types";

export const MODULE_OPERATION_ACTIONS = [
  "enabled",
  "disabled",
  "home-shown",
  "home-hidden",
  "order-changed",
  "uninstalled",
] as const;

export const MODULE_MOVE_DIRECTIONS = ["up", "down"] as const;

export type ModuleOperationAction = (typeof MODULE_OPERATION_ACTIONS)[number];
export type ModuleMoveDirection = (typeof MODULE_MOVE_DIRECTIONS)[number];

export interface ModuleOperationLog {
  readonly id: string;
  readonly moduleId: string;
  readonly moduleName: string;
  readonly action: ModuleOperationAction;
  readonly summary: string;
  readonly occurredAt: string;
}

export interface ModuleRepositorySnapshot {
  readonly modules: readonly ModuleDefinition[];
  readonly operationLogs: readonly ModuleOperationLog[];
  readonly recoveredFromInvalidStorage: boolean;
}

export interface ModuleRepository {
  load(): Promise<ModuleRepositorySnapshot>;
  setEnabled(moduleId: unknown, enabled: unknown): Promise<ModuleRepositorySnapshot>;
  setHomeVisible(moduleId: unknown, homeVisible: unknown): Promise<ModuleRepositorySnapshot>;
  moveModule(moduleId: unknown, direction: unknown): Promise<ModuleRepositorySnapshot>;
  uninstall(moduleId: unknown): Promise<ModuleRepositorySnapshot>;
}
