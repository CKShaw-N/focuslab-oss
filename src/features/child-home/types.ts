// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { ModuleDefinition, ModuleDevice } from "@/module-system";

export interface ChildAudience {
  readonly age: number;
  readonly device: ModuleDevice;
  readonly parentAllowedModuleIds: readonly string[] | null;
}

export interface ChildModuleAvailability {
  readonly accessible: boolean;
  readonly reason:
    | "available"
    | "disabled"
    | "not-installed"
    | "age-restricted"
    | "device-restricted"
    | "parent-restricted"
    | "outside-available-time"
    | "daily-limit-reached";
}

export interface ChildModuleCardModel {
  readonly module: ModuleDefinition;
  readonly featured: boolean;
}
