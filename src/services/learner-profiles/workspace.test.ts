// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { beforeEach, expect, it, vi } from "vitest";
import { changeProfile, readProfileRegistry } from "@/modules/learner-profiles/profiles";
import { createLearnerWorkspace } from "./workspace";
import { workspaceDatabase } from "./workspace-database";
const a = "11111111-1111-4111-8111-111111111111";
const b = "22222222-2222-4222-8222-222222222222";
function setup() {
  const registry = changeProfile(
    changeProfile(readProfileRegistry(null), 0, { type: "create", id: a, name: "甲" }),
    1,
    { type: "create", id: b, name: "乙" },
  );
  return { registry, id: a };
}
const draft = {
  draftId: a,
  revision: 0,
  savedAt: "2026-10-05T00:00:00Z",
  content: {
    kind: "flashcards",
    title: "词汇",
    items: [{ frontText: "你好", backText: "hello", mnemonicHint: "" }],
  },
};
beforeEach(() => localStorage.clear());

it("revokes captured repositories and AI writes after close without affecting another learner", async () => {
  const scope = setup();
  const one = createLearnerWorkspace(localStorage, scope);
  const two = createLearnerWorkspace(localStorage, { ...scope, id: b });
  const captured = one.flashcards.load;
  const loading = one.schulte.load();
  expect(one.pendingOperations()).toBe(1);
  expect(() => one.close()).toThrow("进行中");
  await loading;
  one.close();
  const before = JSON.stringify(localStorage);
  for (const operation of [
    captured,
    () => one.notes.load(),
    () => one.tasks.load(),
    () => one.images.read(7),
    () => one.timer("start"),
    () => one.importReviewedCards(draft),
    () => one.language.getItem("focuslab.language-learning.v1"),
    () => one.palace.getItem("focuslab.memory-palace.v1"),
  ]) {
    expect(operation).toThrow("已关闭");
  }
  expect(JSON.stringify(localStorage)).toBe(before);
  expect(two.importReviewedCards(draft).alreadyImported).toBe(false);
});

it("routes AI card imports to the same cards repository and keeps peers untouched", async () => {
  const scope = setup();
  const one = createLearnerWorkspace(localStorage, scope);
  const two = createLearnerWorkspace(localStorage, { ...scope, id: b });
  one.importReviewedCards(draft);
  expect((await one.flashcards.load()).cards).toHaveLength(1);
  expect((await two.flashcards.load()).cards).toHaveLength(0);
  expect(one.importReviewedCards(draft).alreadyImported).toBe(true);
  expect(two.importReviewedCards(draft).alreadyImported).toBe(false);
  expect(localStorage.getItem("focuslab.flashcards.v1")).toBeNull();
});

it("pins identity even if the caller later changes its selected scope", async () => {
  const scope = setup();
  const expected = workspaceDatabase("notebook", scope);
  const one = createLearnerWorkspace(localStorage, scope);
  scope.id = b;
  scope.registry.profiles[0]!.archived = true;
  expect(one.learnerId).toBe(a);
  const open = vi.fn((name: string) => {
    throw new Error(name);
  });
  vi.stubGlobal("indexedDB", { open });
  try {
    await expect(one.notes.load()).rejects.toThrow(expected);
    await expect(one.tasks.load()).rejects.toThrow(expected);
    expect(open).toHaveBeenCalledTimes(2);
  } finally {
    vi.unstubAllGlobals();
  }
});

it("combines number text and images from one identity for backups", async () => {
  const scope = setup();
  const one = createLearnerWorkspace(localStorage, scope);
  const open = vi.fn((name: string) => {
    throw new Error(name);
  });
  vi.stubGlobal("indexedDB", { open });
  try {
    await expect(one.images.exportBackup()).rejects.toThrow(
      `focuslab.learner.${a}.number-memory.v1.images`,
    );
    expect(localStorage.getItem(`focuslab.learner.${a}.number-memory.v1`)).not.toBeNull();
    expect(localStorage.getItem("focuslab.number-codes.v1")).toBeNull();
  } finally {
    vi.unstubAllGlobals();
  }
});

it("rejects invalid or archived identity before exposing any repositories", () => {
  const scope = setup();
  expect(() => createLearnerWorkspace(localStorage, { ...scope, id: "" })).toThrow();
  scope.registry.profiles[0]!.archived = true;
  expect(() => createLearnerWorkspace(localStorage, scope)).toThrow();
  expect(localStorage.length).toBe(0);
});
