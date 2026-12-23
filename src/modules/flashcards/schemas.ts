// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

import {
  FLASHCARD_MAX_CARDS,
  FLASHCARD_MAX_DECKS,
  FLASHCARD_MAX_REVIEW_RECORDS,
  FLASHCARD_REPOSITORY_SCHEMA_VERSION,
  FLASHCARD_REVIEW_RATINGS,
  FLASHCARD_REVIEW_STRATEGIES,
} from "./constants";

export const flashcardEntityIdSchema = z.string().trim().min(1).max(128);
export const flashcardReviewRatingSchema = z.enum(FLASHCARD_REVIEW_RATINGS);
export const flashcardReviewStrategySchema = z.enum(FLASHCARD_REVIEW_STRATEGIES);
export const flashcardTimestampSchema = z.iso.datetime();

const nullableShortTextSchema = z.string().trim().max(500).nullable();
const localAssetSchema = z.string().regex(/^\/assets\/[a-zA-Z0-9/_-]+\.(png|jpe?g|webp|gif)$/);
const secureRemoteImageSchema = z
  .url()
  .max(2_048)
  .refine((value) => value.startsWith("https://"), {
    message: "远程图片必须使用 HTTPS",
  });

export const flashcardImageUrlSchema = z
  .union([secureRemoteImageSchema, localAssetSchema])
  .nullable();

export const flashcardDeckSchema = z
  .object({
    id: flashcardEntityIdSchema,
    title: z.string().trim().min(1, "请输入卡片组名称").max(80),
    description: z.string().trim().max(300),
    reviewStrategy: flashcardReviewStrategySchema.default("fixed"),
    createdAt: flashcardTimestampSchema,
    updatedAt: flashcardTimestampSchema,
    deletedAt: flashcardTimestampSchema.nullable(),
  })
  .strict();

export const flashcardSchema = z
  .object({
    id: flashcardEntityIdSchema,
    deckId: flashcardEntityIdSchema,
    frontText: z.string().trim().min(1, "请输入卡片正面").max(1_000),
    backText: z.string().trim().min(1, "请输入卡片背面").max(2_000),
    imageUrl: flashcardImageUrlSchema,
    pronunciationText: nullableShortTextSchema,
    exampleSentence: nullableShortTextSchema,
    mnemonicHint: nullableShortTextSchema,
    tags: z
      .array(z.string().trim().min(1).max(40))
      .max(20)
      .refine((tags) => new Set(tags).size === tags.length, "标签不能重复"),
    familiarity: z.number().int().min(0).max(5),
    nextReviewAt: flashcardTimestampSchema,
    createdAt: flashcardTimestampSchema,
    updatedAt: flashcardTimestampSchema,
    deletedAt: flashcardTimestampSchema.nullable(),
  })
  .strict();

export const flashcardReviewRecordSchema = z
  .object({
    id: flashcardEntityIdSchema,
    cardId: flashcardEntityIdSchema,
    deckId: flashcardEntityIdSchema,
    rating: flashcardReviewRatingSchema,
    reviewedAt: flashcardTimestampSchema,
    previousReviewAt: flashcardTimestampSchema,
    nextReviewAt: flashcardTimestampSchema,
    intervalMinutes: z
      .number()
      .int()
      .positive()
      .max(60 * 24 * 365),
    familiarityBefore: z.number().int().min(0).max(5),
    familiarityAfter: z.number().int().min(0).max(5),
  })
  .strict();

export const flashcardDeckDraftSchema = z
  .object({
    title: z.string().trim().min(1, "请输入卡片组名称").max(80),
    description: z.string().trim().max(300),
    reviewStrategy: flashcardReviewStrategySchema.default("fixed"),
  })
  .strict();

export const flashcardCardDraftSchema = z
  .object({
    deckId: flashcardEntityIdSchema,
    frontText: z.string().trim().min(1, "请输入卡片正面").max(1_000),
    backText: z.string().trim().min(1, "请输入卡片背面").max(2_000),
    imageUrl: flashcardImageUrlSchema,
    pronunciationText: nullableShortTextSchema,
    exampleSentence: nullableShortTextSchema,
    mnemonicHint: nullableShortTextSchema,
    tags: z.array(z.string().trim().min(1).max(40)).max(20),
  })
  .strict();

export const flashcardDeckUpdateSchema = z
  .object({
    id: flashcardEntityIdSchema,
    title: z.string().trim().min(1, "请输入卡片组名称").max(80),
    description: z.string().trim().max(300),
    reviewStrategy: flashcardReviewStrategySchema.optional(),
  })
  .strict();

export const flashcardCardUpdateSchema = flashcardCardDraftSchema.extend({
  id: flashcardEntityIdSchema,
});

export const flashcardReviewRequestSchema = z
  .object({
    cardId: flashcardEntityIdSchema,
    rating: flashcardReviewRatingSchema,
  })
  .strict();

export const flashcardRelearnRequestSchema = z
  .object({ cardId: flashcardEntityIdSchema })
  .strict();

export const flashcardExportBundleSchema = z
  .object({
    schemaVersion: z.literal(FLASHCARD_REPOSITORY_SCHEMA_VERSION),
    exportedAt: flashcardTimestampSchema,
    decks: z.array(flashcardDeckSchema).max(FLASHCARD_MAX_DECKS),
    cards: z.array(flashcardSchema).max(FLASHCARD_MAX_CARDS),
  })
  .strict()
  .superRefine((bundle, context) => {
    const deckIds = new Set(bundle.decks.map((deck) => deck.id));
    if (deckIds.size !== bundle.decks.length) {
      context.addIssue({ code: "custom", message: "导入内容包含重复卡片组 ID", path: ["decks"] });
    }
    if (new Set(bundle.cards.map((card) => card.id)).size !== bundle.cards.length) {
      context.addIssue({ code: "custom", message: "导入内容包含重复卡片 ID", path: ["cards"] });
    }
    bundle.cards.forEach((card, index) => {
      if (!deckIds.has(card.deckId)) {
        context.addIssue({
          code: "custom",
          message: "卡片引用了不存在的卡片组",
          path: ["cards", index, "deckId"],
        });
      }
    });
  });

export const flashcardRepositoryEnvelopeSchema = z
  .object({
    schemaVersion: z.literal(FLASHCARD_REPOSITORY_SCHEMA_VERSION),
    decks: z.array(flashcardDeckSchema).max(FLASHCARD_MAX_DECKS),
    cards: z.array(flashcardSchema).max(FLASHCARD_MAX_CARDS),
    reviewRecords: z.array(flashcardReviewRecordSchema).max(FLASHCARD_MAX_REVIEW_RECORDS),
  })
  .strict();

export type FlashcardRepositoryEnvelope = z.infer<typeof flashcardRepositoryEnvelopeSchema>;
