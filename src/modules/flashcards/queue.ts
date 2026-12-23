// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

import { flashcardSchema, flashcardTimestampSchema } from "./schemas";
import type { Flashcard } from "./types";

const flashcardListSchema = z.array(flashcardSchema).max(5_000);

export function selectDueFlashcards(cardsInput: unknown, nowInput: unknown): readonly Flashcard[] {
  const cards = flashcardListSchema.parse(cardsInput);
  const now = flashcardTimestampSchema.parse(nowInput);
  const nowMs = new Date(now).getTime();
  return Object.freeze(
    cards
      .filter((card) => card.deletedAt === null && new Date(card.nextReviewAt).getTime() <= nowMs)
      .sort((left, right) => {
        const dueDifference =
          new Date(left.nextReviewAt).getTime() - new Date(right.nextReviewAt).getTime();
        return (
          dueDifference ||
          left.createdAt.localeCompare(right.createdAt) ||
          left.id.localeCompare(right.id)
        );
      }),
  );
}
