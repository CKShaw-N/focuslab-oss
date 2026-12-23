// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { z } from "zod";

import type {
  arithmeticAnswerSchema,
  arithmeticAttemptSchema,
  arithmeticDifficultySchema,
  arithmeticOperationSchema,
  arithmeticQuestionOperationSchema,
  arithmeticQuestionSchema,
  arithmeticSessionRecordSchema,
  arithmeticSettingsSchema,
} from "./schemas";

export type ArithmeticOperation = z.infer<typeof arithmeticOperationSchema>;
export type ArithmeticQuestionOperation = z.infer<
  typeof arithmeticQuestionOperationSchema
>;
export type ArithmeticDifficulty = z.infer<typeof arithmeticDifficultySchema>;
export type ArithmeticSettings = z.infer<typeof arithmeticSettingsSchema>;
export type ArithmeticAnswer = z.infer<typeof arithmeticAnswerSchema>;
export type ArithmeticQuestion = z.infer<typeof arithmeticQuestionSchema>;
export type ArithmeticAttempt = z.infer<typeof arithmeticAttemptSchema>;
export type ArithmeticSessionRecord = z.infer<typeof arithmeticSessionRecordSchema>;

export type ArithmeticRandom = () => number;

export interface ArithmeticDifficultyState {
  readonly level: ArithmeticDifficulty;
  readonly correctStreak: number;
  readonly wrongStreak: number;
}

export interface ArithmeticRepositorySnapshot {
  readonly settings: ArithmeticSettings;
  readonly records: readonly ArithmeticSessionRecord[];
  readonly recoveredFromInvalidStorage: boolean;
}

export interface ArithmeticRepository {
  load(): Promise<ArithmeticRepositorySnapshot>;
  saveSettings(input: unknown): Promise<ArithmeticRepositorySnapshot>;
  saveRecord(input: unknown): Promise<ArithmeticRepositorySnapshot>;
}
