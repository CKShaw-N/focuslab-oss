// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { beforeEach, describe, expect, it } from "vitest";

import { LocalStorageFlashcardRepository } from "./local-storage-flashcard-repository";

function createHarness() {
  let now = new Date("2026-07-16T08:00:00.000Z");
  let id = 0;
  const repository = new LocalStorageFlashcardRepository({
    storage: localStorage,
    createId: () => `entity-${++id}`,
    now: () => now,
  });
  return {
    repository,
    setNow: (value: string) => {
      now = new Date(value);
    },
  };
}

const cardDraft = {
  deckId: "entity-1",
  frontText: "apple",
  backText: "苹果",
  imageUrl: "https://images.example.com/apple.png",
  pronunciationText: "apple",
  exampleSentence: "I eat an apple.",
  mnemonicHint: "想象一个红苹果",
  tags: ["英语", "水果"],
};

describe("LocalStorageFlashcardRepository", () => {
  beforeEach(() => localStorage.clear());

  it("creates and edits decks and cards with validated fields", async () => {
    const { repository, setNow } = createHarness();
    await repository.createDeck({ title: "英语", description: "基础词汇" });
    await repository.createCard(cardDraft);
    setNow("2026-07-16T09:00:00.000Z");
    await repository.updateDeck({ id: "entity-1", title: "英语词汇", description: "常用词" });
    const snapshot = await repository.updateCard({
      ...cardDraft,
      id: "entity-2",
      frontText: "green apple",
      tags: ["英语"],
    });

    expect(snapshot.decks[0]).toMatchObject({ id: "entity-1", title: "英语词汇" });
    expect(snapshot.cards[0]).toMatchObject({
      id: "entity-2",
      frontText: "green apple",
      familiarity: 0,
    });
  });

  it("exports content and validates JSON imports", async () => {
    const source = createHarness().repository;
    await source.createDeck({ title: "英语", description: "基础词汇" });
    await source.createCard(cardDraft);
    const exported = await source.exportJson();

    localStorage.clear();
    const target = createHarness().repository;
    const imported = await target.importJson(exported);
    expect(imported.decks.map((deck) => deck.title)).toEqual(["英语"]);
    expect(imported.cards.map((card) => card.frontText)).toEqual(["apple"]);
    await expect(target.importJson("not-json")).rejects.toThrow("不是有效 JSON");
    await expect(
      target.importJson(
        JSON.stringify({ schemaVersion: 1, exportedAt: "invalid", decks: [], cards: [] }),
      ),
    ).rejects.toThrow();
  });

  it("imports an older backup without rolling back progress or restoring deleted cards", async () => {
    const { repository, setNow } = createHarness();
    await repository.createDeck({ title: "英语", description: "" });
    await repository.createCard({ ...cardDraft, imageUrl: null });
    await repository.createCard({ ...cardDraft, frontText: "pear", imageUrl: null });
    const oldBackup = await repository.exportJson();
    setNow("2026-07-16T08:05:00.000Z");
    const reviewed = await repository.recordReview({ cardId: "entity-2", rating: "good" });
    const progress = reviewed.cards.find((card) => card.id === "entity-2");
    await repository.deleteCard("entity-3");

    setNow("2026-07-16T08:10:00.000Z");
    const merged = await repository.importJson(oldBackup);
    expect(merged.cards.find((card) => card.id === "entity-2")).toEqual(progress);
    expect(merged.cards.find((card) => card.id === "entity-3")?.deletedAt).not.toBeNull();
  });

  it("changes a deck's review strategy when title and description are passed along", async () => {
    const { repository } = createHarness();
    await repository.createDeck({ title: "英语", description: "基础" });
    const updated = await repository.updateDeck({
      id: "entity-1",
      title: "英语",
      description: "基础",
      reviewStrategy: "leitner",
    });
    expect(updated.decks[0]?.reviewStrategy).toBe("leitner");
  });

  it("records scheduling results and keeps learning history after soft deletion", async () => {
    const { repository, setNow } = createHarness();
    await repository.createDeck({ title: "英语", description: "" });
    await repository.createCard({ ...cardDraft, imageUrl: null });
    setNow("2026-07-16T08:05:00.000Z");
    const reviewed = await repository.recordReview({ cardId: "entity-2", rating: "good" });

    expect(reviewed.cards[0]).toMatchObject({ familiarity: 1 });
    expect(reviewed.reviewRecords[0]).toMatchObject({
      cardId: "entity-2",
      intervalMinutes: 4_320,
      rating: "good",
    });

    setNow("2026-07-16T08:10:00.000Z");
    const deleted = await repository.deleteDeck("entity-1");
    expect(deleted.decks[0]?.deletedAt).toBe("2026-07-16T08:10:00.000Z");
    expect(deleted.cards[0]?.deletedAt).toBe("2026-07-16T08:10:00.000Z");
    expect(deleted.reviewRecords).toHaveLength(1);
  });

  it("makes a reviewed card immediately available without deleting its history", async () => {
    const { repository, setNow } = createHarness();
    await repository.createDeck({ title: "英语", description: "" });
    await repository.createCard({ ...cardDraft, imageUrl: null });
    setNow("2026-07-16T08:05:00.000Z");
    const reviewed = await repository.recordReview({ cardId: "entity-2", rating: "good" });

    expect(reviewed.reviewRecords).toHaveLength(1);
    expect(reviewed.cards[0]?.nextReviewAt).toBe("2026-07-19T08:05:00.000Z");

    setNow("2026-07-16T08:10:00.000Z");
    const relearned = await repository.relearnCard({ cardId: "entity-2" });

    expect(relearned.cards[0]).toMatchObject({
      id: "entity-2",
      nextReviewAt: "2026-07-16T08:10:00.000Z",
      updatedAt: "2026-07-16T08:10:00.000Z",
    });
    expect(relearned.reviewRecords).toEqual(reviewed.reviewRecords);
  });

  it.each(["{broken", "", "null", '{"schemaVersion":999}'])(
    "preserves invalid storage: %s",
    async (raw) => {
      localStorage.setItem("focuslab.flashcards.v1", raw);
      const repository = createHarness().repository;
      await expect(repository.load()).rejects.toThrow("已停止读写");
      await expect(repository.createDeck({ title: "不能覆盖", description: "" })).rejects.toThrow();
      await expect(repository.exportJson()).rejects.toThrow();
      expect(localStorage.getItem("focuslab.flashcards.v1")).toBe(raw);
    },
  );
});
