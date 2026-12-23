// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

export type ModuleRegistryErrorCode =
  "duplicate-id" | "module-not-found" | "module-not-removable" | "invalid-status-transition";

export class ModuleRegistryError extends Error {
  readonly code: ModuleRegistryErrorCode;
  readonly moduleId: string;

  constructor(code: ModuleRegistryErrorCode, moduleId: string, message: string) {
    super(message);
    this.name = "ModuleRegistryError";
    this.code = code;
    this.moduleId = moduleId;
  }
}
