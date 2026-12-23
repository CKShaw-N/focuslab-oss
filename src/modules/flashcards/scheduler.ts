// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { FLASHCARD_REVIEW_INTERVAL_MINUTES } from "./constants";
import {
  flashcardReviewRatingSchema,
  flashcardReviewStrategySchema,
  flashcardSchema,
  flashcardTimestampSchema,
} from "./schemas";
import type {
  FlashcardReviewStrategy,
  FlashcardScheduleResult,
} from "./types";

export const FLASHCARD_REVIEW_STRATEGY_LABELS = {
  fixed: "固定间隔",
  ebbinghaus: "艾宾浩斯节奏",
  leitner: "莱特纳盒",
} satisfies Record<FlashcardReviewStrategy, string>;

const EBBINGHAUS_INTERVALS = [10, 24 * 60, 2 * 24 * 60, 4 * 24 * 60, 7 * 24 * 60, 15 * 24 * 60] as const;
const LEITNER_INTERVALS = [10, 24 * 60, 2 * 24 * 60, 4 * 24 * 60, 7 * 24 * 60, 14 * 24 * 60] as const;

function nextFamiliarity(current: number, rating: keyof typeof FLASHCARD_REVIEW_INTERVAL_MINUTES) {
  if (rating === "again") return Math.max(0, current - 1);
  if (rating === "hard") return current;
  if (rating === "good") return Math.min(5, current + 1);
  return Math.min(5, current + 2);
}

export function getFlashcardReviewIntervalMinutes(
  strategyInput: unknown,
  ratingInput: unknown,
  currentFamiliarity: number,
): number {
  const strategy = flashcardReviewStrategySchema.parse(strategyInput);
  const rating = flashcardReviewRatingSchema.parse(ratingInput);
  const familiarity = nextFamiliarity(currentFamiliarity, rating);

  if (strategy === "fixed") return FLASHCARD_REVIEW_INTERVAL_MINUTES[rating];
  if (rating === "again") return 10;
  const intervals = strategy === "ebbinghaus" ? EBBINGHAUS_INTERVALS : LEITNER_INTERVALS;
  return intervals[familiarity] ?? intervals.at(-1) ?? 10;
}

export function formatFlashcardInterval(minutes: number): string {
  if (minutes < 60) return `${minutes} 分钟`;
  if (minutes < 24 * 60) return `${Math.round(minutes / 60)} 小时`;
  return `${Math.round(minutes / (24 * 60))} 天`;
}

export function scheduleFlashcardReview(
  cardInput: unknown,
  ratingInput: unknown,
  reviewedAtInput: unknown,
  strategyInput: unknown = "fixed",
): FlashcardScheduleResult {
  const card = flashcardSchema.parse(cardInput);
  const rating = flashcardReviewRatingSchema.parse(ratingInput);
  const reviewedAt = flashcardTimestampSchema.parse(reviewedAtInput);
  const strategy = flashcardReviewStrategySchema.parse(strategyInput);
  const intervalMinutes = getFlashcardReviewIntervalMinutes(
    strategy,
    rating,
    card.familiarity,
  );
  const nextReviewAt = new Date(
    new Date(reviewedAt).getTime() + intervalMinutes * 60_000,
  ).toISOString();

  return {
    familiarity: nextFamiliarity(card.familiarity, rating),
    intervalMinutes,
    nextReviewAt,
  };
}
