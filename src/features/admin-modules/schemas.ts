// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

import { MODULE_CATEGORIES, MODULE_STATUSES } from "@/module-system";

export const adminModuleSearchSchema = z.string().max(100);
export const adminModuleCategoryFilterSchema = z.union([
  z.literal("all"),
  z.enum(MODULE_CATEGORIES),
]);
export const adminModuleStatusFilterSchema = z.union([z.literal("all"), z.enum(MODULE_STATUSES)]);

export type AdminModuleCategoryFilter = z.infer<typeof adminModuleCategoryFilterSchema>;
export type AdminModuleStatusFilter = z.infer<typeof adminModuleStatusFilterSchema>;
