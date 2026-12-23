// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";
import {
  arithmeticAttemptSchema,
  arithmeticQuestionSchema,
  arithmeticSettingsSchema,
  arithmeticDifficultySchema,
} from "@/modules/arithmetic";

export const ARITHMETIC_DRAFT_KEY = "focuslab.arithmetic.draft.v1";
export const arithmeticDraftSchema = z
  .object({
    version: z.literal(1),
    sessionId: z.string().min(1).max(128),
    startedAt: z.number().finite().nonnegative(),
    settings: arithmeticSettingsSchema,
    current: z.object({ question: arithmeticQuestionSchema, retry: z.boolean() }).strict(),
    difficulty: z
      .object({
        level: arithmeticDifficultySchema,
        correctStreak: z.number().int().nonnegative(),
        wrongStreak: z.number().int().nonnegative(),
      })
      .strict(),
    attempts: z.array(arithmeticAttemptSchema).max(300),
    wrongQuestions: z.array(arithmeticQuestionSchema).max(100),
    retryQueue: z.array(arithmeticQuestionSchema).max(100),
    reinforcementQueue: z.array(arithmeticQuestionSchema).max(100),
    baseAnswered: z.number().int().min(0).max(100),
    value: z.string().max(100),
    remainder: z.string().max(100),
    note: z.string().max(2000),
    remainingSeconds: z.number().int().min(0).max(1800).nullable(),
  })
  .strict();
export type ArithmeticDraft = z.infer<typeof arithmeticDraftSchema>;

export class ArithmeticDraftConflictError extends Error {}

export function readArithmeticDraftText(): string | null {
  return window.localStorage.getItem(ARITHMETIC_DRAFT_KEY);
}

export function assertArithmeticDraftUnchanged(expected: string | null): void {
  if (readArithmeticDraftText() !== expected) {
    throw new ArithmeticDraftConflictError("Recovery data changed in another page");
  }
}

export function loadArithmeticDraft(): ArithmeticDraft | null {
  const raw = window.localStorage.getItem(ARITHMETIC_DRAFT_KEY);
  return raw === null ? null : arithmeticDraftSchema.parse(JSON.parse(raw) as unknown);
}
export function saveArithmeticDraft(input: unknown): string {
  const raw = JSON.stringify(arithmeticDraftSchema.parse(input));
  window.localStorage.setItem(ARITHMETIC_DRAFT_KEY, raw);
  return raw;
}
export function removeArithmeticDraft(): void {
  window.localStorage.removeItem(ARITHMETIC_DRAFT_KEY);
}

/** Export the exact stored text, including invalid JSON, without modifying it. */
export function downloadArithmeticDraft(): void {
  const raw = window.localStorage.getItem(ARITHMETIC_DRAFT_KEY);
  if (raw === null) throw new Error("No saved draft");
  const url = URL.createObjectURL(new Blob([raw], { type: "text/plain;charset=utf-8" }));
  const link = document.createElement("a");
  link.href = url;
  link.download = "focuslab-arithmetic-draft-backup.txt";
  document.body.appendChild(link);
  try {
    link.click();
  } finally {
    link.remove();
    window.setTimeout(() => URL.revokeObjectURL(url), 1000);
  }
}
