// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

export const ARITHMETIC_OPERATIONS = [
  "add",
  "subtract",
  "multiply",
  "divide",
  "mixed",
] as const;

export const ARITHMETIC_QUESTION_OPERATIONS = [
  "add",
  "subtract",
  "multiply",
  "divide",
] as const;

export const ARITHMETIC_MIN_DIFFICULTY = 1;
export const ARITHMETIC_MAX_DIFFICULTY = 5;
export const ARITHMETIC_CORRECT_STREAK_TO_LEVEL_UP = 5;
export const ARITHMETIC_WRONG_STREAK_TO_LEVEL_DOWN = 3;
export const ARITHMETIC_MAX_RECORDS = 500;
export const ARITHMETIC_REPOSITORY_SCHEMA_VERSION = 1;

export const DEFAULT_ARITHMETIC_SETTINGS = {
  operation: "mixed",
  minOperand: 0,
  maxOperand: 20,
  questionCount: 10,
  timeLimitSeconds: 0,
  allowNegativeResults: false,
  allowRemainders: false,
  repeatWrongAnswers: true,
  showHints: true,
  startingDifficulty: 2,
} as const;
