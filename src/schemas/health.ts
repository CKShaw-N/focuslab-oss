// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

export const healthResponseSchema = z
  .object({
    service: z.literal("focus-learning-platform"),
    status: z.literal("ok"),
    timestamp: z.iso.datetime(),
    version: z.string().regex(/^(0|[1-9]\d*)\.(0|[1-9]\d*)\.(0|[1-9]\d*)$/),
  })
  .strict();

export type HealthResponse = z.infer<typeof healthResponseSchema>;
