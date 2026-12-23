// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { beforeEach, expect, it } from "vitest";
import {
  changeProfile,
  learnerStorageKey,
  readProfileRegistry,
} from "@/modules/learner-profiles/profiles";
import {
  LocalStorageArithmeticRepository,
  ARITHMETIC_REPOSITORY_STORAGE_KEY,
} from "@/services/arithmetic/local-storage-arithmetic-repository";
import {
  LocalStorageFlashcardRepository,
  FLASHCARD_REPOSITORY_STORAGE_KEY,
} from "@/services/flashcards/local-storage-flashcard-repository";
import { DEFAULT_ARITHMETIC_SETTINGS } from "@/modules/arithmetic";

const a = "11111111-1111-4111-8111-111111111111";
const b = "22222222-2222-4222-8222-222222222222";
const first = changeProfile(readProfileRegistry(null), 0, { type: "create", id: a, name: "甲" });
const registry = changeProfile(first, 1, { type: "create", id: b, name: "乙" });
const options = (id: string) => ({ storage: localStorage, learner: { registry, id } });
beforeEach(() => localStorage.clear());

it("isolates arithmetic settings and leaves shared data untouched", async () => {
  localStorage.setItem(ARITHMETIC_REPOSITORY_STORAGE_KEY, "legacy-untouched");
  const one = new LocalStorageArithmeticRepository(options(a));
  const two = new LocalStorageArithmeticRepository(options(b));
  await one.saveSettings({ ...DEFAULT_ARITHMETIC_SETTINGS, operation: "multiply" });
  expect((await two.load()).settings).toEqual(DEFAULT_ARITHMETIC_SETTINGS);
  expect((await one.load()).settings.operation).toBe("multiply");
  expect(localStorage.getItem(ARITHMETIC_REPOSITORY_STORAGE_KEY)).toBe("legacy-untouched");
  const key = learnerStorageKey(registry, a, "arithmetic");
  localStorage.setItem(key, "broken");
  await expect(one.saveSettings(DEFAULT_ARITHMETIC_SETTINGS)).rejects.toThrow();
  expect(localStorage.getItem(key)).toBe("broken");
  expect((await two.load()).settings).toEqual(DEFAULT_ARITHMETIC_SETTINGS);
});

it("isolates cards, reviews, export and explicit import between learners", async () => {
  localStorage.setItem(FLASHCARD_REPOSITORY_STORAGE_KEY, "legacy-untouched");
  const one = new LocalStorageFlashcardRepository(options(a));
  const two = new LocalStorageFlashcardRepository(options(b));
  const deck = (await one.createDeck({ title: "甲的卡组", description: "" })).decks[0]!;
  const card = (
    await one.createCard({
      deckId: deck.id,
      frontText: "apple",
      backText: "苹果",
      imageUrl: null,
      pronunciationText: "",
      exampleSentence: "",
      mnemonicHint: "",
      tags: [],
    })
  ).cards[0]!;
  await one.recordReview({ cardId: card.id, rating: "good" });
  await expect(two.recordReview({ cardId: card.id, rating: "good" })).rejects.toThrow();
  expect((await two.load()).cards).toHaveLength(0);
  expect(JSON.parse(await two.exportJson()).decks).toHaveLength(0);
  const original = localStorage.getItem(learnerStorageKey(registry, a, "flashcards"));
  await two.importJson(await one.exportJson());
  expect((await two.load()).cards).toHaveLength(1);
  // Existing content export does not include review history.
  expect((await two.load()).reviewRecords).toHaveLength(0);
  await two.deleteDeck(deck.id);
  expect((await one.load()).decks[0]?.deletedAt).toBeNull();
  expect((await one.load()).reviewRecords).toHaveLength(1);
  expect(localStorage.getItem(learnerStorageKey(registry, a, "flashcards"))).toBe(original);
  expect(localStorage.getItem(FLASHCARD_REPOSITORY_STORAGE_KEY)).toBe("legacy-untouched");
});

it("blocks scoped card corruption and keeps other learners intact", async () => {
  const one = new LocalStorageFlashcardRepository(options(a));
  const two = new LocalStorageFlashcardRepository(options(b));
  await two.createDeck({ title: "乙", description: "" });
  const key = learnerStorageKey(registry, a, "flashcards");
  localStorage.setItem(key, '{"schemaVersion":999}');
  await expect(one.load()).rejects.toThrow();
  await expect(one.createDeck({ title: "甲", description: "" })).rejects.toThrow();
  await expect(one.importJson(await two.exportJson())).rejects.toThrow();
  expect(localStorage.getItem(key)).toBe('{"schemaVersion":999}');
  expect((await two.load()).decks[0]?.title).toBe("乙");
});

it("rejects archived and unknown scopes for both repositories", () => {
  const archived = changeProfile(registry, 2, { type: "archive", id: a });
  for (const Repo of [LocalStorageArithmeticRepository, LocalStorageFlashcardRepository]) {
    expect(() => new Repo(options(""))).toThrow();
    expect(
      () => new Repo({ storage: localStorage, learner: { registry: archived, id: a } }),
    ).toThrow();
  }
  expect(localStorage.length).toBe(0);
});
