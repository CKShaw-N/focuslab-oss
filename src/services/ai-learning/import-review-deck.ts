// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { savedLearningDraftSchema } from "./browser-draft-store";
import { prepareFlashcardDrafts } from "@/modules/ai-learning/flashcard-preview";
import { flashcardRepositoryEnvelopeSchema } from "@/modules/flashcards";
import { FLASHCARD_REPOSITORY_STORAGE_KEY } from "@/services/flashcards/local-storage-flashcard-repository";
import { learnerStorageKey } from "@/modules/learner-profiles/profiles";
import type { WorkspaceScope } from "@/services/learner-profiles/workspace-database";

/** Single validated localStorage write: never use the legacy overwrite-style JSON import. */
export function importReviewedLearningDeck(
  input: unknown,
  storage: Storage,
  now = new Date(),
  scope?: WorkspaceScope,
) {
  const draft = savedLearningDraftSchema.parse(input);
  const deckId = `ai-${draft.draftId}`;
  const cards = prepareFlashcardDrafts(draft.content, deckId);
  const key =
    scope === undefined
      ? FLASHCARD_REPOSITORY_STORAGE_KEY
      : learnerStorageKey(scope.registry, scope.id, "flashcards");
  const original = storage.getItem(key);
  // Corrupt or future-version data must not be reset by this new import path.
  const current = flashcardRepositoryEnvelopeSchema.parse(
    original === null
      ? {
          schemaVersion: 1,
          decks: [],
          cards: [],
          reviewRecords: [],
        }
      : JSON.parse(original),
  );
  const existing = current.decks.find((deck) => deck.id === deckId);
  if (existing) {
    if (existing.deletedAt !== null)
      throw new Error("这批卡片曾加入后被删除，不会自动恢复。需要重建时请先复制学习内容。");
    return { deckId, alreadyImported: true };
  }
  const timestamp = now.toISOString();
  const incoming = cards.map((card, index) => ({
    ...card,
    id: `${deckId}-${index}`,
    familiarity: 0,
    nextReviewAt: timestamp,
    createdAt: timestamp,
    updatedAt: timestamp,
    deletedAt: null,
  }));
  if (current.cards.some((card) => incoming.some((item) => item.id === card.id)))
    throw new Error("卡片编号冲突，未修改数据");
  const next = flashcardRepositoryEnvelopeSchema.parse({
    ...current,
    decks: [
      {
        id: deckId,
        title: draft.content.title,
        description: "经监护人核对的 AI 学习卡片",
        reviewStrategy: "fixed",
        createdAt: timestamp,
        updatedAt: timestamp,
        deletedAt: null,
      },
      ...current.decks,
    ],
    cards: [...incoming, ...current.cards],
  });
  if (storage.getItem(key) !== original) throw new Error("卡组已在其他页面变更，请重新尝试");
  storage.setItem(key, JSON.stringify(next));
  return { deckId, alreadyImported: false };
}
