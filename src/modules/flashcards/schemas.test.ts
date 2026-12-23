// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { flashcardExportBundleSchema, flashcardImageUrlSchema } from "./schemas";

describe("flashcard schemas", () => {
  it("accepts HTTPS and local asset images but rejects unsafe URLs", () => {
    expect(flashcardImageUrlSchema.parse("https://images.example.com/apple.png")).toBeTruthy();
    expect(flashcardImageUrlSchema.parse("/assets/flashcards/apple.webp")).toBeTruthy();
    expect(() => flashcardImageUrlSchema.parse("http://images.example.com/apple.png")).toThrow();
    expect(() => flashcardImageUrlSchema.parse("javascript:alert(1)")).toThrow();
    expect(() =>
      flashcardImageUrlSchema.parse(`https://example.com/${"a".repeat(2049)}`),
    ).toThrow();
  });

  it("rejects imports containing dangling card references", () => {
    expect(() =>
      flashcardExportBundleSchema.parse({
        schemaVersion: 1,
        exportedAt: "2026-07-16T08:00:00.000Z",
        decks: [],
        cards: [
          {
            id: "card-1",
            deckId: "missing-deck",
            frontText: "front",
            backText: "back",
            imageUrl: null,
            pronunciationText: null,
            exampleSentence: null,
            mnemonicHint: null,
            tags: [],
            familiarity: 0,
            nextReviewAt: "2026-07-16T08:00:00.000Z",
            createdAt: "2026-07-16T08:00:00.000Z",
            updatedAt: "2026-07-16T08:00:00.000Z",
            deletedAt: null,
          },
        ],
      }),
    ).toThrow(/不存在的卡片组/);
  });
});
