// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

import { builtInLessons, type BuiltInLessonId } from "./built-in-lessons";

export const lessons = builtInLessons;

export function normalizeAnswer(value: string): string {
  return (
    value
      .normalize("NFKC")
      // iPad and phone keyboards type curly apostrophes and quotes by default.
      .replace(/[\u2018\u2019\u02BC`´]/gu, "'")
      .replace(/[\u201C\u201D]/gu, '"')
      .trim()
      .toLowerCase()
      // Children often end with a comma or similar ("Hi,"); trailing punctuation never changes the word.
      .replace(/[\s.!?,;:。！？，；：、]+$/u, "")
      .trim()
      .replace(/\s+/g, " ")
  );
}

/**
 * Recall order for a round: shuffled so children can't answer by remembering the study order.
 * With two or more items the result always differs from the study order.
 */
export function shuffleRecallOrder(indices: readonly number[], random = Math.random): number[] {
  const order = [...indices];
  if (order.length < 2) return order;
  for (let attempt = 0; attempt < 5; attempt++) {
    for (let i = order.length - 1; i > 0; i--) {
      const j = Math.floor(random() * (i + 1));
      [order[i], order[j]] = [order[j]!, order[i]!];
    }
    if (order.some((value, index) => value !== indices[index])) return order;
  }
  // A stuck random source still gets a different order: rotate by one.
  return [...indices.slice(1), indices[0]!];
}

export function answerMatches(value: string, accepted: readonly string[]): boolean {
  return accepted.some((answer) => normalizeAnswer(answer) === normalizeAnswer(value));
}

const recordSchema = z
  .object({
    id: z.uuid(),
    lessonId: z.union([
      z.enum(builtInLessons.map((lesson) => lesson.id) as [BuiltInLessonId, ...BuiltInLessonId[]]),
      z.string().regex(/^ai-[0-9a-f-]{36}$/),
      // Film-clip listening rounds; itemIndex then points into movieClips.
      z.literal("movie-listening"),
    ]),
    lessonTitle: z.string().max(80).optional(),
    completedAt: z.iso.datetime(),
    seconds: z.number().int().min(0).max(86400),
    attempts: z
      .array(
        z
          .object({
            itemIndex: z.number().int().min(0).max(99),
            answer: z.string().max(200),
            correct: z.boolean(),
          })
          .strict(),
      )
      .min(1)
      .max(10),
  })
  .strict();
export type LanguageRecord = z.infer<typeof recordSchema>;
export const languageHistorySchema = z
  .object({ schemaVersion: z.literal(1), records: z.array(recordSchema).max(1000) })
  .strict();
export const LANGUAGE_RECORD_LIMIT = 1000;
export const LANGUAGE_STORAGE_KEY = "focuslab.language-learning.v1";
type StoragePort = Pick<Storage, "getItem" | "setItem">;

export function loadLanguageHistory(storage: StoragePort) {
  const raw = storage.getItem(LANGUAGE_STORAGE_KEY);
  return raw === null
    ? { schemaVersion: 1 as const, records: [] as LanguageRecord[] }
    : languageHistorySchema.parse(JSON.parse(raw));
}

export function saveLanguageRecord(storage: StoragePort, record: LanguageRecord) {
  const value = recordSchema.parse(record);
  const original = storage.getItem(LANGUAGE_STORAGE_KEY);
  const history =
    original === null
      ? { schemaVersion: 1 as const, records: [] as LanguageRecord[] }
      : languageHistorySchema.parse(JSON.parse(original));
  const existing = history.records.find((entry) => entry.id === value.id);
  if (existing) {
    if (JSON.stringify(existing) !== JSON.stringify(value))
      throw new Error("记录冲突，未覆盖原数据");
    return history;
  }
  // Keep the newest records so a full history never blocks saving the next round.
  const next = languageHistorySchema.parse({
    ...history,
    records: [...history.records, value].slice(-LANGUAGE_RECORD_LIMIT),
  });
  if (storage.getItem(LANGUAGE_STORAGE_KEY) !== original)
    throw new Error("记录已在另一页面改变，请重试");
  storage.setItem(LANGUAGE_STORAGE_KEY, JSON.stringify(next));
  return next;
}
