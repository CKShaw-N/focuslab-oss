// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";
import { noteSchema, type Note } from "./store";

export const MAX_BACKUP_BYTES = 32 * 1024 * 1024;
const backupSchema = z
  .object({
    format: z.literal("focuslab-notebook"),
    version: z.literal(1),
    exportedAt: z.string().datetime(),
    notes: z.array(noteSchema).max(1000),
  })
  .strict();

export function validateNotes(input: unknown): Note[] {
  const notes = z.array(noteSchema).max(1000).parse(input);
  if (new Set(notes.map((note) => note.id)).size !== notes.length)
    throw new Error("备份包含重复笔记编号，未导入");
  return notes;
}

export function parseBackup(text: string): Note[] {
  if (new TextEncoder().encode(text).length > MAX_BACKUP_BYTES)
    throw new Error("备份不能超过 32MB");
  try {
    return validateNotes(backupSchema.parse(JSON.parse(text)).notes);
  } catch {
    throw new Error("备份格式、版本或笔记内容无效，未导入");
  }
}

export function exportBackup(notes: Note[]): string {
  const text = JSON.stringify(
    {
      format: "focuslab-notebook",
      version: 1,
      exportedAt: new Date().toISOString(),
      notes: validateNotes(notes),
    },
    null,
    2,
  );
  if (new TextEncoder().encode(text).length > MAX_BACKUP_BYTES)
    throw new Error("笔记超过 32MB 导出上限；请先复制重要正文备份");
  return text;
}

export function mergeBackup(current: Note[], incoming: Note[]) {
  validateNotes(current);
  validateNotes(incoming);
  const ids = new Set(current.map((note) => note.id));
  const added = incoming
    .filter((note) => !ids.has(note.id))
    .map((note) => ({ ...note, revision: 1 }));
  if (current.length + added.length > 1000)
    throw new Error("合并后超过 1000 条上限（含回收站），未导入");
  return { notes: [...current, ...added], added, skipped: incoming.length - added.length };
}
