// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

export const FLASHCARD_REPOSITORY_SCHEMA_VERSION = 1 as const;
export const FLASHCARD_REVIEW_RATINGS = ["again", "hard", "good", "easy"] as const;
export const FLASHCARD_REVIEW_STRATEGIES = ["fixed", "ebbinghaus", "leitner"] as const;
export const FLASHCARD_MAX_DECKS = 100;
export const FLASHCARD_MAX_CARDS = 5_000;
export const FLASHCARD_MAX_REVIEW_RECORDS = 20_000;

export const FLASHCARD_REVIEW_INTERVAL_MINUTES = {
  again: 10,
  hard: 24 * 60,
  good: 3 * 24 * 60,
  easy: 7 * 24 * 60,
} as const;
