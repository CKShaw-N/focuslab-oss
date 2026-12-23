// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, it, vi } from "vitest";
import { changeProfile, readProfileRegistry } from "@/modules/learner-profiles/profiles";
import { workspaceDatabase } from "./workspace-database";
import {
  loadNotes,
  saveNote,
  importNotes,
  permanentlyDeleteNote,
  type Note,
} from "@/features/notebook/store";
import { createLearnerTaskRepository } from "@/features/notebook/task-repository";
import { updateTimer } from "@/features/pomodoro/timer-store";
const a = "11111111-1111-4111-8111-111111111111";
const b = "22222222-2222-4222-8222-222222222222";
const registry = changeProfile(
  changeProfile(readProfileRegistry(null), 0, { type: "create", id: a, name: "甲" }),
  1,
  { type: "create", id: b, name: "乙" },
);
const one = { registry, id: a };
const two = { registry, id: b };
const note: Note = {
  id: a,
  title: "笔记",
  body: "- [ ] 读书",
  category: "",
  important: false,
  deleted: false,
  revision: 0,
  updatedAt: "2026-10-05T00:00:00Z",
};

it("keeps legacy names and separates learners and modules", () => {
  expect(workspaceDatabase("notebook")).toBe("focuslab.notebook");
  expect(workspaceDatabase("pomodoro")).toBe("focuslab.pomodoro");
  expect(
    new Set([
      workspaceDatabase("notebook", one),
      workspaceDatabase("notebook", two),
      workspaceDatabase("pomodoro", one),
    ]).size,
  ).toBe(3);
});

it("routes note reads, saves, imports, deletion and task operations to one scope", async () => {
  const open = vi.fn((_name: string) => {
    void _name;
    throw new Error("stop before IndexedDB");
  });
  vi.stubGlobal("indexedDB", { open });
  try {
    const tasks = createLearnerTaskRepository(one);
    for (const operation of [
      () => loadNotes(one),
      () => saveNote(note, one),
      () => importNotes([note], one),
      () => permanentlyDeleteNote({ ...note, deleted: true }, one),
      () => tasks.load(),
      () => tasks.save(note),
    ]) {
      await expect(operation()).rejects.toThrow("stop before");
    }
    expect(open.mock.calls.map((call) => call[0])).toEqual(
      Array(6).fill(workspaceDatabase("notebook", one)),
    );
    await expect(loadNotes(two)).rejects.toThrow();
    expect(open).toHaveBeenLastCalledWith(workspaceDatabase("notebook", two), 1);
  } finally {
    vi.unstubAllGlobals();
  }
});

it("routes timer actions independently and refuses archived identities before IO", async () => {
  const open = vi.fn((_name: string) => {
    void _name;
    throw new Error("stop before IndexedDB");
  });
  vi.stubGlobal("indexedDB", { open });
  try {
    await expect(updateTimer("start", one)).rejects.toThrow("stop before");
    await expect(updateTimer("tick", two)).rejects.toThrow("stop before");
    expect(open.mock.calls.map((call) => call[0])).toEqual([
      workspaceDatabase("pomodoro", one),
      workspaceDatabase("pomodoro", two),
    ]);
    const archived = { registry: changeProfile(registry, 2, { type: "archive", id: a }), id: a };
    await expect(loadNotes(archived)).rejects.toThrow();
    await expect(updateTimer("reset", archived)).rejects.toThrow();
    expect(() => createLearnerTaskRepository(archived)).toThrow();
    expect(open).toHaveBeenCalledTimes(2);
  } finally {
    vi.unstubAllGlobals();
  }
});
