// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { selectDueFlashcards } from "@/modules/flashcards/queue";
import { LocalStorageFlashcardRepository } from "@/services/flashcards/local-storage-flashcard-repository";

/**
 * How many flashcards are due now, read without changing anything. A damaged or missing
 * card store counts as none, so the home page never fails because of the cards.
 */
export async function countDueFlashcards(storage: Storage, now: Date): Promise<number> {
  try {
    const snapshot = await new LocalStorageFlashcardRepository({ storage }).load();
    return selectDueFlashcards(snapshot.cards, now.toISOString()).length;
  } catch {
    return 0;
  }
}
