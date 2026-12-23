// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { z } from "zod";

import type {
  childProfileSchema,
  moduleAccessPolicySchema,
  parentControlSnapshotSchema,
  parentTaskSchema,
  portalRoleSchema,
  trainingAccessRequestSchema,
} from "./schemas";

export type PortalRole = z.infer<typeof portalRoleSchema>;
export type ChildProfile = z.infer<typeof childProfileSchema>;
export type ParentTask = z.infer<typeof parentTaskSchema>;
export type ModuleAccessPolicy = z.infer<typeof moduleAccessPolicySchema>;
export type ParentControlSnapshot = z.infer<typeof parentControlSnapshotSchema>;
export type TrainingAccessRequest = z.infer<typeof trainingAccessRequestSchema>;

export type PermissionDenialReason =
  | "module-not-authorized"
  | "size-not-authorized"
  | "mode-not-authorized"
  | "outside-available-time"
  | "daily-limit-reached";

export type PermissionDecision =
  | { readonly allowed: true; readonly reason: "allowed" }
  | { readonly allowed: false; readonly reason: PermissionDenialReason };
