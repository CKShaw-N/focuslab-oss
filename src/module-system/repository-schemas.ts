// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

import { MODULE_MOVE_DIRECTIONS, MODULE_OPERATION_ACTIONS } from "./repository";
import { moduleIdSchema, moduleManifestListSchema } from "./schemas";

export const MODULE_REPOSITORY_SCHEMA_VERSION = 1 as const;

export const moduleMoveSchema = z
  .object({
    moduleId: moduleIdSchema,
    direction: z.enum(MODULE_MOVE_DIRECTIONS),
  })
  .strict();

export const moduleOperationLogSchema = z
  .object({
    id: z.string().min(1).max(128),
    moduleId: moduleIdSchema,
    moduleName: z.string().trim().min(1).max(80),
    action: z.enum(MODULE_OPERATION_ACTIONS),
    summary: z.string().trim().min(1).max(240),
    occurredAt: z.iso.datetime(),
  })
  .strict();

export const moduleRepositoryEnvelopeSchema = z
  .object({
    schemaVersion: z.literal(MODULE_REPOSITORY_SCHEMA_VERSION),
    modules: moduleManifestListSchema,
    operationLogs: z.array(moduleOperationLogSchema).max(200),
  })
  .strict();

export type ModuleRepositoryEnvelope = z.infer<typeof moduleRepositoryEnvelopeSchema>;
