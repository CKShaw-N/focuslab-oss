// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { Note } from "./store";
import { addTask, readTasks, toggleTask } from "./tasks";

/** Legacy projection, not a permanent task ID: valid only for this note revision. */
export function projectTasks(notes: readonly Note[]) {
  return (
    notes
      .filter((note) => !note.deleted)
      .flatMap((note) =>
        readTasks(note.body).map((task) => ({ ...task, note, key: `${note.id}:${task.line}` })),
      )
      // Stable order across reloads: most recently changed note first, then line order.
      .sort(
        (left, right) =>
          right.note.updatedAt.localeCompare(left.note.updatedAt) || left.line - right.line,
      )
  );
}

/** IDs and time are supplied by the application, keeping this rule deterministic. */
export function createTaskNote(title: string, id: string, updatedAt: string): Note {
  return {
    id,
    title: title.trim(),
    body: addTask("", title),
    category: "待办",
    important: false,
    deleted: false,
    revision: 0,
    updatedAt,
  };
}

export function changeTaskCompletion(note: Note, line: number, completed: boolean): Note {
  if (note.deleted) throw new Error("回收站中的待办不能修改，请先恢复笔记");
  return { ...note, body: toggleTask(note.body, line, completed) };
}

export function taskRemarks(body: string): string {
  const taskLines = new Set(readTasks(body).map((task) => task.line));
  return body
    .split(/\r?\n/)
    .filter((_, line) => !taskLines.has(line))
    .join("\n")
    .trim();
}

/** Persistence must reject stale revisions and resolve only after durable commit. */
export interface TaskNoteRepository {
  load(): Promise<Note[]>;
  save(note: Note): Promise<Note>;
}
