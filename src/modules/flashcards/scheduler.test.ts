// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { FLASHCARD_REVIEW_INTERVAL_MINUTES } from "./constants";
import {
  formatFlashcardInterval,
  getFlashcardReviewIntervalMinutes,
  scheduleFlashcardReview,
} from "./scheduler";

const card = {
  id: "card-1",
  deckId: "deck-1",
  frontText: "apple",
  backText: "苹果",
  imageUrl: null,
  pronunciationText: null,
  exampleSentence: null,
  mnemonicHint: null,
  tags: [],
  familiarity: 2,
  nextReviewAt: "2026-07-16T00:00:00.000Z",
  createdAt: "2026-07-16T00:00:00.000Z",
  updatedAt: "2026-07-16T00:00:00.000Z",
  deletedAt: null,
};

describe("scheduleFlashcardReview", () => {
  it.each([
    ["again", 10, 1],
    ["hard", 1_440, 2],
    ["good", 4_320, 3],
    ["easy", 10_080, 4],
  ] as const)("schedules %s independently from UI", (rating, intervalMinutes, familiarity) => {
    const result = scheduleFlashcardReview(card, rating, "2026-07-16T08:00:00.000Z");

    expect(result).toEqual({
      familiarity,
      intervalMinutes,
      nextReviewAt: new Date(
        new Date("2026-07-16T08:00:00.000Z").getTime() + intervalMinutes * 60_000,
      ).toISOString(),
    });
    expect(FLASHCARD_REVIEW_INTERVAL_MINUTES[rating]).toBe(intervalMinutes);
  });

  it("keeps familiarity within zero and five", () => {
    expect(
      scheduleFlashcardReview({ ...card, familiarity: 0 }, "again", card.updatedAt).familiarity,
    ).toBe(0);
    expect(
      scheduleFlashcardReview({ ...card, familiarity: 5 }, "easy", card.updatedAt).familiarity,
    ).toBe(5);
  });

  it("supports Ebbinghaus and Leitner review strategies", () => {
    expect(
      getFlashcardReviewIntervalMinutes("ebbinghaus", "good", 2),
    ).toBe(5_760);
    expect(getFlashcardReviewIntervalMinutes("leitner", "easy", 4)).toBe(
      20_160,
    );
    expect(
      scheduleFlashcardReview(
        card,
        "good",
        "2026-07-16T08:00:00.000Z",
        "ebbinghaus",
      ).intervalMinutes,
    ).toBe(5_760);
  });

  it("formats review intervals for the strategy preview", () => {
    expect(formatFlashcardInterval(10)).toBe("10 分钟");
    expect(formatFlashcardInterval(1_440)).toBe("1 天");
    expect(formatFlashcardInterval(4_320)).toBe("3 天");
  });
});
