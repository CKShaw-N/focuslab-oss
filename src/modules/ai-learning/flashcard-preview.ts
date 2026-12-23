// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { flashcardCardDraftSchema, flashcardEntityIdSchema } from "@/modules/flashcards/schemas";
import { generatedContentSchema } from "./contracts";

/** Convert edited preview data only; caller must confirm and commit separately. */
export function prepareFlashcardDrafts(content: unknown, deckId: string) {
  const parsed = generatedContentSchema.parse(content);
  if (parsed.kind !== "flashcards") throw new Error("仅卡片内容可加入卡组");
  const target = flashcardEntityIdSchema.parse(deckId);
  return parsed.items.map((item) =>
    flashcardCardDraftSchema.parse({
      deckId: target,
      frontText: item.frontText,
      backText: item.backText,
      mnemonicHint: item.mnemonicHint || null,
      imageUrl: null,
      pronunciationText: null,
      exampleSentence: null,
      tags: [],
    }),
  );
}
