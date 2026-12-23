// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { z } from "zod";

import type {
  flashcardCardDraftSchema,
  flashcardDeckDraftSchema,
  flashcardDeckSchema,
  flashcardExportBundleSchema,
  flashcardReviewRatingSchema,
  flashcardReviewStrategySchema,
  flashcardReviewRecordSchema,
  flashcardSchema,
} from "./schemas";

export type FlashcardDeck = z.infer<typeof flashcardDeckSchema>;
type FlashcardData = z.infer<typeof flashcardSchema>;
export type Flashcard = Omit<FlashcardData, "tags"> & { readonly tags: readonly string[] };
export type FlashcardReviewRecord = z.infer<typeof flashcardReviewRecordSchema>;
export type FlashcardReviewRating = z.infer<typeof flashcardReviewRatingSchema>;
export type FlashcardReviewStrategy = z.infer<typeof flashcardReviewStrategySchema>;
export type FlashcardDeckDraft = z.infer<typeof flashcardDeckDraftSchema>;
export type FlashcardCardDraft = z.infer<typeof flashcardCardDraftSchema>;
export type FlashcardExportBundle = z.infer<typeof flashcardExportBundleSchema>;

export interface FlashcardScheduleResult {
  readonly familiarity: number;
  readonly intervalMinutes: number;
  readonly nextReviewAt: string;
}

export interface FlashcardRepositorySnapshot {
  readonly decks: readonly FlashcardDeck[];
  readonly cards: readonly Flashcard[];
  readonly reviewRecords: readonly FlashcardReviewRecord[];
  readonly recoveredFromInvalidStorage: boolean;
}

export interface FlashcardRepository {
  load(): Promise<FlashcardRepositorySnapshot>;
  createDeck(input: unknown): Promise<FlashcardRepositorySnapshot>;
  updateDeck(input: unknown): Promise<FlashcardRepositorySnapshot>;
  deleteDeck(input: unknown): Promise<FlashcardRepositorySnapshot>;
  createCard(input: unknown): Promise<FlashcardRepositorySnapshot>;
  updateCard(input: unknown): Promise<FlashcardRepositorySnapshot>;
  deleteCard(input: unknown): Promise<FlashcardRepositorySnapshot>;
  recordReview(input: unknown): Promise<FlashcardRepositorySnapshot>;
  relearnCard(input: unknown): Promise<FlashcardRepositorySnapshot>;
  importJson(input: unknown): Promise<FlashcardRepositorySnapshot>;
  exportJson(): Promise<string>;
}
