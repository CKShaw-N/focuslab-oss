// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";
import { schulteRepositoryEnvelopeSchema } from "@/modules/schulte-grid";

export const MAX_SCHULTE_RECOVERY_BYTES = 10 * 1024 * 1024;
const rawBackupSchema = z
  .object({
    format: z.literal("focuslab-schulte-raw-backup"),
    version: z.literal(1),
    exportedAt: z.string().datetime(),
    storageKey: z.literal("focuslab.schulte-grid.v1"),
    raw: z.string(),
  })
  .strict();

export function parseSchulteRecovery(text: string) {
  if (new TextEncoder().encode(text).length > MAX_SCHULTE_RECOVERY_BYTES)
    throw new Error("恢复文件不能超过 10MB");
  try {
    const parsed: unknown = JSON.parse(text);
    const wrapper = rawBackupSchema.safeParse(parsed);
    const envelope = schulteRepositoryEnvelopeSchema.parse(
      wrapper.success ? JSON.parse(wrapper.data.raw) : parsed,
    );
    return envelope;
  } catch {
    throw new Error("备份不是有效的当前版本舒尔特数据；损坏或旧版本原文仅可用于排查，未恢复。");
  }
}
