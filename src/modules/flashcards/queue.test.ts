// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { selectDueFlashcards } from "./queue";

function card(id: string, nextReviewAt: string, deletedAt: string | null = null) {
  return {
    id,
    deckId: "deck-1",
    frontText: id,
    backText: id,
    imageUrl: null,
    pronunciationText: null,
    exampleSentence: null,
    mnemonicHint: null,
    tags: [],
    familiarity: 0,
    nextReviewAt,
    createdAt: "2026-07-16T00:00:00.000Z",
    updatedAt: "2026-07-16T00:00:00.000Z",
    deletedAt,
  };
}

describe("selectDueFlashcards", () => {
  it("returns only active cards due now in due-time order", () => {
    const queue = selectDueFlashcards(
      [
        card("later", "2026-07-16T09:00:00.000Z"),
        card("due-2", "2026-07-16T07:30:00.000Z"),
        card("due-1", "2026-07-16T07:00:00.000Z"),
        card("deleted", "2026-07-16T06:00:00.000Z", "2026-07-16T07:00:00.000Z"),
      ],
      "2026-07-16T08:00:00.000Z",
    );

    expect(queue.map((item) => item.id)).toEqual(["due-1", "due-2"]);
  });
});
