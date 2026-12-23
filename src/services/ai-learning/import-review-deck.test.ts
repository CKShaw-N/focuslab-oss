// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { beforeEach, describe, expect, it, vi } from "vitest";
import { importReviewedLearningDeck } from "./import-review-deck";
import { FLASHCARD_REPOSITORY_STORAGE_KEY as key } from "@/services/flashcards/local-storage-flashcard-repository";
const draft = {
  draftId: "f41b279b-5d12-4b80-a7f0-6a856f3d6fbb",
  revision: 0,
  savedAt: "2026-09-28T12:00:00Z",
  content: {
    kind: "flashcards",
    title: "测试卡组",
    items: [
      { frontText: "你好", backText: "hello", mnemonicHint: "" },
      { frontText: "再见", backText: "bye", mnemonicHint: "" },
    ],
  },
};
describe("reviewed AI cards import", () => {
  beforeEach(() => localStorage.clear());
  it("writes a whole deck once and deduplicates after reload", () => {
    const write = vi.spyOn(Storage.prototype, "setItem");
    try {
      expect(importReviewedLearningDeck(draft, localStorage).alreadyImported).toBe(false);
      expect(write).toHaveBeenCalledTimes(1);
      expect(importReviewedLearningDeck(draft, localStorage).alreadyImported).toBe(true);
      expect(write).toHaveBeenCalledTimes(1);
      const value = JSON.parse(localStorage.getItem(key)!);
      expect(value.decks).toHaveLength(1);
      expect(value.cards).toHaveLength(2);
      expect(value.cards[0].familiarity).toBe(0);
    } finally {
      write.mockRestore();
    }
  });
  it("preserves existing cards and their review progress", () => {
    importReviewedLearningDeck(draft, localStorage);
    const previous = JSON.parse(localStorage.getItem(key)!);
    previous.cards[0].familiarity = 3;
    localStorage.setItem(key, JSON.stringify(previous));
    importReviewedLearningDeck(
      { ...draft, draftId: "a41b279b-5d12-4b80-a7f0-6a856f3d6fbb" },
      localStorage,
    );
    const result = JSON.parse(localStorage.getItem(key)!);
    expect(result.decks).toHaveLength(2);
    expect(
      result.cards.find((card: { id: string }) => card.id === previous.cards[0].id).familiarity,
    ).toBe(3);
  });
  it("refuses corrupt data without recovery or overwriting", () => {
    localStorage.setItem(key, "bad");
    expect(() => importReviewedLearningDeck(draft, localStorage)).toThrow();
    expect(localStorage.getItem(key)).toBe("bad");
  });
  it("does not leave partial data when storage rejects the write", () => {
    const write = vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("quota");
    });
    try {
      expect(() => importReviewedLearningDeck(draft, localStorage)).toThrow();
      expect(localStorage.getItem(key)).toBeNull();
    } finally {
      write.mockRestore();
    }
  });
  it("does not restore a deliberately deleted deck", () => {
    importReviewedLearningDeck(draft, localStorage);
    const value = JSON.parse(localStorage.getItem(key)!);
    value.decks[0].deletedAt = draft.savedAt;
    localStorage.setItem(key, JSON.stringify(value));
    expect(() => importReviewedLearningDeck(draft, localStorage)).toThrow("不会自动恢复");
  });
});
