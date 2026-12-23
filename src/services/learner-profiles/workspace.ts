// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { learnerStorageKey } from "@/modules/learner-profiles/profiles";
import type { WorkspaceScope } from "./workspace-database";
import { createLearnerLanguageStore, createLearnerPalaceStore } from "./learning-stores";
import { LocalStorageSchulteRepository } from "@/services/schulte-grid/local-storage-schulte-repository";
import { LocalStorageArithmeticRepository } from "@/services/arithmetic/local-storage-arithmetic-repository";
import { LocalStorageFlashcardRepository } from "@/services/flashcards/local-storage-flashcard-repository";
import { LocalStorageNumberCodeRepository } from "@/services/number-memory/local-storage-number-code-repository";
import {
  loadNotes,
  saveNote,
  importNotes,
  permanentlyDeleteNote,
  type Note,
} from "@/features/notebook/store";
import { updateTimer } from "@/features/pomodoro/timer-store";
import type { TimerAction } from "@/features/pomodoro/timer";
import {
  readNumberImage,
  writeNumberImage,
  importNumberImages,
} from "@/services/number-memory/local-number-images";
import { createNumberImageBackup } from "@/services/number-memory/number-image-backup";
import { importReviewedLearningDeck } from "@/services/ai-learning/import-review-deck";
import { createOperationGate } from "./operation-gate";

/** One immutable identity for all persistence. Not an active-profile selector. */
export function createLearnerWorkspace(storage: Storage, input: WorkspaceScope) {
  const scope = structuredClone(input);
  learnerStorageKey(scope.registry, scope.id, "notebook");
  const gate = createOperationGate();
  const options = { storage, learner: scope };
  const notes = gate.wrap({
    load: () => loadNotes(scope),
    save: (note: Note) => saveNote(note, scope),
    import: (notes: Note[]) => importNotes(notes, scope),
    permanentlyDelete: (note: Note) => permanentlyDeleteNote(note, scope),
  });
  const codes = new LocalStorageNumberCodeRepository(options);
  return Object.freeze({
    learnerId: scope.id,
    close: () => gate.close(),
    invalidate: () => gate.invalidate(),
    pendingOperations: () => gate.pending(),
    schulte: gate.wrap(new LocalStorageSchulteRepository(options)),
    arithmetic: gate.wrap(new LocalStorageArithmeticRepository(options)),
    flashcards: gate.wrap(new LocalStorageFlashcardRepository(options)),
    numberCodes: gate.wrap(codes),
    language: gate.wrap({ ...createLearnerLanguageStore(storage, scope) }),
    palace: gate.wrap({ ...createLearnerPalaceStore(storage, scope) }),
    notes,
    tasks: Object.freeze({ load: notes.load, save: notes.save }),
    timer: (action: TimerAction) => gate.run(() => updateTimer(action, scope)),
    images: gate.wrap({
      read: (number: number) => readNumberImage(number, scope),
      write: (number: number, blob: Blob | null) => writeNumberImage(number, blob, scope),
      import: (images: readonly { number: number; blob: Blob }[], replace: boolean) =>
        importNumberImages(images, replace, scope),
      // Derive text and images from the same scope; callers cannot mix their sources.
      exportBackup: async () => createNumberImageBackup(await codes.exportJson(), scope),
    }),
    importReviewedCards: (input: unknown) =>
      gate.run(() => importReviewedLearningDeck(input, storage, new Date(), scope)),
  });
}
