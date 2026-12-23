// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";
import {
  languageHistorySchema,
  LANGUAGE_STORAGE_KEY,
  loadLanguageHistory,
  type LanguageRecord,
} from "./learning";
export const MAX_HISTORY_BACKUP_BYTES = 4 * 1024 * 1024;
type Store = Pick<Storage, "getItem" | "setItem">;
function validate(records: unknown): LanguageRecord[] {
  const value = languageHistorySchema.parse({ schemaVersion: 1, records }).records;
  if (new Set(value.map((record) => record.id)).size !== value.length) throw new Error("编号重复");
  return value;
}
export function exportLanguageHistory(store: Store) {
  const raw = JSON.stringify(
    {
      format: "focuslab-language-history",
      version: 1,
      records: validate(loadLanguageHistory(store).records),
    },
    null,
    2,
  );
  if (new TextEncoder().encode(raw).length > MAX_HISTORY_BACKUP_BYTES) throw new Error("备份过大");
  return raw;
}
export function parseLanguageHistoryBackup(raw: string) {
  if (new TextEncoder().encode(raw).length > MAX_HISTORY_BACKUP_BYTES) throw new Error("备份过大");
  const value = z
    .object({
      format: z.literal("focuslab-language-history"),
      version: z.literal(1),
      records: languageHistorySchema.shape.records,
    })
    .strict()
    .parse(JSON.parse(raw));
  return validate(value.records);
}
export function previewLanguageHistory(current: LanguageRecord[], incoming: LanguageRecord[]) {
  validate(current);
  validate(incoming);
  const ids = new Set(current.map((record) => record.id));
  const added = incoming.filter((record) => !ids.has(record.id));
  return {
    records: validate([...current, ...added]),
    added: added.length,
    skipped: incoming.length - added.length,
  };
}
export function mergeLanguageHistory(store: Store, incoming: LanguageRecord[]) {
  const before = store.getItem(LANGUAGE_STORAGE_KEY);
  const result = previewLanguageHistory(loadLanguageHistory(store).records, incoming);
  if (store.getItem(LANGUAGE_STORAGE_KEY) !== before) throw new Error("数据已改变，请重新预览");
  if (result.added)
    store.setItem(
      LANGUAGE_STORAGE_KEY,
      JSON.stringify({ schemaVersion: 1, records: result.records }),
    );
  return result;
}
