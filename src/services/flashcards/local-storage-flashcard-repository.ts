// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";
import { learnerStorageKey, type ProfileRegistry } from "@/modules/learner-profiles/profiles";

import {
  FLASHCARD_MAX_REVIEW_RECORDS,
  FLASHCARD_REPOSITORY_SCHEMA_VERSION,
  flashcardCardDraftSchema,
  flashcardCardUpdateSchema,
  flashcardDeckDraftSchema,
  flashcardDeckUpdateSchema,
  flashcardEntityIdSchema,
  flashcardExportBundleSchema,
  flashcardRepositoryEnvelopeSchema,
  flashcardRelearnRequestSchema,
  flashcardReviewRequestSchema,
  scheduleFlashcardReview,
  type Flashcard,
  type FlashcardDeck,
  type FlashcardRepository,
  type FlashcardRepositoryEnvelope,
  type FlashcardRepositorySnapshot,
  type FlashcardReviewRecord,
} from "@/modules/flashcards";

export const FLASHCARD_REPOSITORY_STORAGE_KEY = "focuslab.flashcards.v1";

const importJsonTextSchema = z.string().min(1, "请输入 JSON 内容").max(5_000_000);

export interface LocalStorageFlashcardRepositoryOptions {
  readonly storage: Storage;
  readonly learner?: { readonly registry: ProfileRegistry; readonly id: string };
  readonly createId?: () => string;
  readonly now?: () => Date;
}

interface LoadedEnvelope {
  readonly envelope: FlashcardRepositoryEnvelope;
  readonly recoveredFromInvalidStorage: boolean;
}

function defaultCreateId(): string {
  return globalThis.crypto.randomUUID();
}

interface Versioned {
  readonly id: string;
  readonly updatedAt: string;
}

function mergeNewest<T extends Versioned>(local: readonly T[], incoming: readonly T[]): T[] {
  const merged = new Map(local.map((item) => [item.id, item]));
  for (const item of incoming) {
    const existing = merged.get(item.id);
    if (!existing || Date.parse(item.updatedAt) > Date.parse(existing.updatedAt)) {
      merged.set(item.id, item);
    }
  }
  return [...merged.values()];
}

export class LocalStorageFlashcardRepository implements FlashcardRepository {
  readonly #storage: Storage;
  readonly #storageKey: string;
  readonly #createId: () => string;
  readonly #now: () => Date;

  constructor({
    createId = defaultCreateId,
    now = () => new Date(),
    storage,
    learner,
  }: LocalStorageFlashcardRepositoryOptions) {
    this.#storage = storage;
    this.#storageKey =
      learner === undefined
        ? FLASHCARD_REPOSITORY_STORAGE_KEY
        : learnerStorageKey(learner.registry, learner.id, "flashcards");
    this.#createId = createId;
    this.#now = now;
  }

  async load(): Promise<FlashcardRepositorySnapshot> {
    return this.toSnapshot(this.readEnvelope());
  }

  async createDeck(input: unknown): Promise<FlashcardRepositorySnapshot> {
    const draft = flashcardDeckDraftSchema.parse(input);
    const current = this.readEnvelope();
    const timestamp = this.#now().toISOString();
    const deck = {
      ...draft,
      id: this.#createId(),
      createdAt: timestamp,
      updatedAt: timestamp,
      deletedAt: null,
    };
    return this.saveEnvelope({
      ...current.envelope,
      decks: [deck, ...current.envelope.decks],
    });
  }

  async updateDeck(input: unknown): Promise<FlashcardRepositorySnapshot> {
    const update = flashcardDeckUpdateSchema.parse(input);
    const current = this.readEnvelope();
    this.requireActiveDeck(current.envelope.decks, update.id);
    return this.saveEnvelope({
      ...current.envelope,
      decks: current.envelope.decks.map((deck) =>
        deck.id === update.id
          ? {
              ...deck,
              title: update.title,
              description: update.description,
              reviewStrategy: update.reviewStrategy ?? deck.reviewStrategy,
              updatedAt: this.#now().toISOString(),
            }
          : deck,
      ),
    });
  }

  async deleteDeck(input: unknown): Promise<FlashcardRepositorySnapshot> {
    const id = flashcardEntityIdSchema.parse(input);
    const current = this.readEnvelope();
    this.requireActiveDeck(current.envelope.decks, id);
    const deletedAt = this.#now().toISOString();
    return this.saveEnvelope({
      ...current.envelope,
      decks: current.envelope.decks.map((deck) =>
        deck.id === id ? { ...deck, deletedAt, updatedAt: deletedAt } : deck,
      ),
      cards: current.envelope.cards.map((card) =>
        card.deckId === id && card.deletedAt === null
          ? { ...card, deletedAt, updatedAt: deletedAt }
          : card,
      ),
    });
  }

  async createCard(input: unknown): Promise<FlashcardRepositorySnapshot> {
    const draft = flashcardCardDraftSchema.parse(input);
    const current = this.readEnvelope();
    this.requireActiveDeck(current.envelope.decks, draft.deckId);
    const timestamp = this.#now().toISOString();
    const card = {
      ...draft,
      id: this.#createId(),
      familiarity: 0,
      nextReviewAt: timestamp,
      createdAt: timestamp,
      updatedAt: timestamp,
      deletedAt: null,
    };
    return this.saveEnvelope({ ...current.envelope, cards: [card, ...current.envelope.cards] });
  }

  async updateCard(input: unknown): Promise<FlashcardRepositorySnapshot> {
    const update = flashcardCardUpdateSchema.parse(input);
    const current = this.readEnvelope();
    this.requireActiveDeck(current.envelope.decks, update.deckId);
    const existing = this.requireActiveCard(current.envelope.cards, update.id);
    return this.saveEnvelope({
      ...current.envelope,
      cards: current.envelope.cards.map((card) =>
        card.id === update.id
          ? { ...existing, ...update, updatedAt: this.#now().toISOString() }
          : card,
      ),
    });
  }

  async deleteCard(input: unknown): Promise<FlashcardRepositorySnapshot> {
    const id = flashcardEntityIdSchema.parse(input);
    const current = this.readEnvelope();
    this.requireActiveCard(current.envelope.cards, id);
    const deletedAt = this.#now().toISOString();
    return this.saveEnvelope({
      ...current.envelope,
      cards: current.envelope.cards.map((card) =>
        card.id === id ? { ...card, deletedAt, updatedAt: deletedAt } : card,
      ),
    });
  }

  async recordReview(input: unknown): Promise<FlashcardRepositorySnapshot> {
    const request = flashcardReviewRequestSchema.parse(input);
    const current = this.readEnvelope();
    const card = this.requireActiveCard(current.envelope.cards, request.cardId);
    const deck = this.requireActiveDeck(current.envelope.decks, card.deckId);
    const reviewedAt = this.#now().toISOString();
    const schedule = scheduleFlashcardReview(card, request.rating, reviewedAt, deck.reviewStrategy);
    const record: FlashcardReviewRecord = {
      id: this.#createId(),
      cardId: card.id,
      deckId: card.deckId,
      rating: request.rating,
      reviewedAt,
      // The last real review of this card (or when it was created), not its last edit.
      previousReviewAt:
        current.envelope.reviewRecords
          .filter((entry) => entry.cardId === card.id)
          .map((entry) => entry.reviewedAt)
          .sort()
          .at(-1) ?? card.createdAt,
      nextReviewAt: schedule.nextReviewAt,
      intervalMinutes: schedule.intervalMinutes,
      familiarityBefore: card.familiarity,
      familiarityAfter: schedule.familiarity,
    };
    return this.saveEnvelope({
      ...current.envelope,
      cards: current.envelope.cards.map((candidate) =>
        candidate.id === card.id
          ? {
              ...candidate,
              familiarity: schedule.familiarity,
              nextReviewAt: schedule.nextReviewAt,
              updatedAt: reviewedAt,
            }
          : candidate,
      ),
      reviewRecords: [record, ...current.envelope.reviewRecords].slice(
        0,
        FLASHCARD_MAX_REVIEW_RECORDS,
      ),
    });
  }

  async relearnCard(input: unknown): Promise<FlashcardRepositorySnapshot> {
    const request = flashcardRelearnRequestSchema.parse(input);
    const current = this.readEnvelope();
    const card = this.requireActiveCard(current.envelope.cards, request.cardId);
    this.requireActiveDeck(current.envelope.decks, card.deckId);
    const timestamp = this.#now().toISOString();
    return this.saveEnvelope({
      ...current.envelope,
      cards: current.envelope.cards.map((candidate) =>
        candidate.id === card.id
          ? { ...candidate, nextReviewAt: timestamp, updatedAt: timestamp }
          : candidate,
      ),
    });
  }

  async importJson(input: unknown): Promise<FlashcardRepositorySnapshot> {
    const jsonText = importJsonTextSchema.parse(input);
    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      throw new Error("导入内容不是有效 JSON");
    }
    const bundle = flashcardExportBundleSchema.parse(parsed);
    const current = this.readEnvelope();
    // Merge item by item: whichever copy changed last wins, so importing an older backup
    // never rolls back review progress or brings back something deleted since.
    const decks = mergeNewest(
      current.envelope.decks,
      bundle.decks.map((deck) => ({ ...deck, deletedAt: null })),
    );
    const activeDeckIds = new Set(
      decks.filter((deck) => deck.deletedAt === null).map((deck) => deck.id),
    );
    const localCardIds = new Set(current.envelope.cards.map((card) => card.id));
    const cards = mergeNewest(
      current.envelope.cards,
      bundle.cards
        .map((card) => ({ ...card, deletedAt: null }))
        .filter((card) => localCardIds.has(card.id) || activeDeckIds.has(card.deckId)),
    );
    return this.saveEnvelope({ ...current.envelope, decks, cards });
  }

  async exportJson(): Promise<string> {
    const current = this.readEnvelope().envelope;
    const activeDecks = current.decks.filter((deck) => deck.deletedAt === null);
    const activeDeckIds = new Set(activeDecks.map((deck) => deck.id));
    const bundle = flashcardExportBundleSchema.parse({
      schemaVersion: FLASHCARD_REPOSITORY_SCHEMA_VERSION,
      exportedAt: this.#now().toISOString(),
      decks: activeDecks,
      cards: current.cards.filter(
        (card) => card.deletedAt === null && activeDeckIds.has(card.deckId),
      ),
    });
    return JSON.stringify(bundle, null, 2);
  }

  private requireActiveDeck(decks: readonly FlashcardDeck[], id: string): FlashcardDeck {
    const deck = decks.find((candidate) => candidate.id === id && candidate.deletedAt === null);
    if (!deck) throw new Error("卡片组不存在或已删除");
    return deck;
  }

  private requireActiveCard(cards: readonly Flashcard[], id: string): Flashcard {
    const card = cards.find((candidate) => candidate.id === id && candidate.deletedAt === null);
    if (!card) throw new Error("卡片不存在或已删除");
    return card;
  }

  private readEnvelope(): LoadedEnvelope {
    const raw = this.#storage.getItem(this.#storageKey);
    if (raw === null) {
      const envelope = this.createSeedEnvelope();
      this.writeEnvelope(envelope);
      return { envelope, recoveredFromInvalidStorage: false };
    }
    try {
      const parsed: unknown = JSON.parse(raw);
      const result = flashcardRepositoryEnvelopeSchema.safeParse(parsed);
      if (result.success) return { envelope: result.data, recoveredFromInvalidStorage: false };
    } catch {
      // Invalid JSON follows the validated recovery path below.
    }
    throw new Error("卡片数据损坏或版本不兼容，已停止读写并保留原始数据。请勿清除浏览器数据。");
  }

  private createSeedEnvelope(): FlashcardRepositoryEnvelope {
    return flashcardRepositoryEnvelopeSchema.parse({
      schemaVersion: FLASHCARD_REPOSITORY_SCHEMA_VERSION,
      decks: [],
      cards: [],
      reviewRecords: [],
    });
  }

  private saveEnvelope(input: unknown): FlashcardRepositorySnapshot {
    const envelope = flashcardRepositoryEnvelopeSchema.parse(input);
    this.writeEnvelope(envelope);
    return this.toSnapshot({ envelope, recoveredFromInvalidStorage: false });
  }

  private writeEnvelope(envelope: FlashcardRepositoryEnvelope): void {
    this.#storage.setItem(this.#storageKey, JSON.stringify(envelope));
  }

  private toSnapshot(state: LoadedEnvelope): FlashcardRepositorySnapshot {
    return Object.freeze({
      decks: Object.freeze(state.envelope.decks.map((deck) => Object.freeze({ ...deck }))),
      cards: Object.freeze(
        state.envelope.cards.map((card) =>
          Object.freeze({ ...card, tags: Object.freeze([...card.tags]) }),
        ),
      ),
      reviewRecords: Object.freeze(
        state.envelope.reviewRecords.map((record) => Object.freeze({ ...record })),
      ),
      recoveredFromInvalidStorage: state.recoveredFromInvalidStorage,
    });
  }
}

export function createBrowserFlashcardRepository(): FlashcardRepository {
  if (typeof window === "undefined") {
    throw new Error("Browser flashcard repository is only available in the browser");
  }
  return new LocalStorageFlashcardRepository({ storage: window.localStorage });
}
