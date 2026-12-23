// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { loadNotes, saveNote } from "./store";
import type { TaskNoteRepository } from "./task-domain";
import {
  workspaceDatabase,
  type WorkspaceScope,
} from "@/services/learner-profiles/workspace-database";

/** Compatibility adapter; retains existing IndexedDB transactions and backup format. */
export const browserTaskRepository: TaskNoteRepository = {
  load: loadNotes,
  save: saveNote,
};

export function createLearnerTaskRepository(scope: WorkspaceScope): TaskNoteRepository {
  workspaceDatabase("notebook", scope);
  const fixedScope = structuredClone(scope);
  return { load: () => loadNotes(fixedScope), save: (note) => saveNote(note, fixedScope) };
}
