// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { beforeEach, describe, expect, it } from "vitest";

import { LocalStorageFlashcardRepository } from "@/services/flashcards/local-storage-flashcard-repository";

import { countDueFlashcards } from "./due-flashcards";

describe("countDueFlashcards", () => {
  beforeEach(() => localStorage.clear());

  it("counts new cards as due", async () => {
    const repository = new LocalStorageFlashcardRepository({ storage: localStorage });
    const withDeck = await repository.createDeck({ title: "动物", description: "" });
    const deckId = withDeck.decks[0]!.id;
    const card = {
      deckId,
      imageUrl: null,
      pronunciationText: null,
      exampleSentence: null,
      mnemonicHint: null,
      tags: [],
    };
    await repository.createCard({ ...card, frontText: "cat", backText: "猫" });
    await repository.createCard({ ...card, frontText: "dog", backText: "狗" });
    expect(await countDueFlashcards(localStorage, new Date(Date.now() + 1_000))).toBe(2);
  });

  it("treats missing or damaged storage as none", async () => {
    expect(await countDueFlashcards(localStorage, new Date())).toBe(0);
    localStorage.setItem("focuslab.flashcards.v1", "{broken");
    expect(await countDueFlashcards(localStorage, new Date())).toBe(0);
    expect(localStorage.getItem("focuslab.flashcards.v1")).toBe("{broken");
  });
});
