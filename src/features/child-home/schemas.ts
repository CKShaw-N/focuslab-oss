// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

import { MODULE_DEVICES, moduleIdSchema } from "@/module-system";

export const childAudienceSchema = z
  .object({
    age: z.number().int().min(3).max(18),
    device: z.enum(MODULE_DEVICES),
    parentAllowedModuleIds: z.array(moduleIdSchema).max(100).nullable(),
  })
  .strict();

export const viewportWidthSchema = z.number().int().positive().max(100_000);
