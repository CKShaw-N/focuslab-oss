// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

export { ModuleRegistryError, type ModuleRegistryErrorCode } from "./errors";
export { ModuleRegistry } from "./registry";
export {
  MODULE_MOVE_DIRECTIONS,
  MODULE_OPERATION_ACTIONS,
  type ModuleMoveDirection,
  type ModuleOperationAction,
  type ModuleOperationLog,
  type ModuleRepository,
  type ModuleRepositorySnapshot,
} from "./repository";
export {
  MODULE_REPOSITORY_SCHEMA_VERSION,
  moduleMoveSchema,
  moduleOperationLogSchema,
  moduleRepositoryEnvelopeSchema,
  type ModuleRepositoryEnvelope,
} from "./repository-schemas";
export {
  moduleEnablementSchema,
  moduleIdSchema,
  moduleManifestListSchema,
  moduleManifestSchema,
  moduleOrderSchema,
  moduleQuerySchema,
  moduleVisibilitySchema,
  type ModuleManifest,
} from "./schemas";
export {
  filterEnabledModules,
  filterModulesByAge,
  filterModulesByDevice,
  sortModuleDefinitions,
} from "./selectors";
export {
  MODULE_CATEGORIES,
  MODULE_DEVICES,
  MODULE_PERMISSIONS,
  MODULE_STATUSES,
  type ModuleCategory,
  type ModuleDefinition,
  type ModuleDevice,
  type ModulePermission,
  type ModuleQuery,
  type ModuleStatus,
} from "./types";
