// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { z } from "zod";

import type {
  numberCodeContentSchema,
  numberCodeExportBundleSchema,
  numberCodeOverrideSchema,
  numberCodeUpdateSchema,
  numberMemoryTrainingModeSchema,
} from "./schemas";

export type NumberCodeContent = z.infer<typeof numberCodeContentSchema>;
export type NumberCodeOverride = z.infer<typeof numberCodeOverrideSchema>;
export type NumberCodeUpdate = z.infer<typeof numberCodeUpdateSchema>;
export type NumberCodeExportBundle = z.infer<typeof numberCodeExportBundleSchema>;
export type NumberMemoryTrainingMode = z.infer<typeof numberMemoryTrainingModeSchema>;

export interface NumberCode extends NumberCodeContent {
  readonly number: number;
  readonly source: "system" | "custom";
  readonly updatedAt: string | null;
}

export interface NumberCodeRepositorySnapshot {
  readonly codes: readonly NumberCode[];
  readonly overrides: readonly NumberCodeOverride[];
  readonly recoveredFromInvalidStorage: boolean;
}

export interface NumberCodeRepository {
  load(): Promise<NumberCodeRepositorySnapshot>;
  saveOverride(input: unknown): Promise<NumberCodeRepositorySnapshot>;
  restoreDefault(input: unknown): Promise<NumberCodeRepositorySnapshot>;
  restoreAllDefaults(): Promise<NumberCodeRepositorySnapshot>;
  importJson(input: unknown): Promise<NumberCodeRepositorySnapshot>;
  exportJson(): Promise<string>;
}

export interface NumberChoiceQuestion {
  readonly mode: "number-to-image" | "image-to-number";
  readonly target: NumberCode;
  readonly options: readonly NumberCode[];
}

export interface NumberSequenceChallenge {
  readonly direction: "forward" | "reverse";
  readonly values: readonly number[];
  readonly expected: readonly number[];
}
