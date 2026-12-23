// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { beforeEach, expect, it, vi } from "vitest";
import {
  changeProfile,
  learnerStorageKey,
  readProfileRegistry,
} from "@/modules/learner-profiles/profiles";
import {
  LocalStorageNumberCodeRepository,
  NUMBER_CODE_REPOSITORY_STORAGE_KEY,
} from "./local-storage-number-code-repository";
import {
  numberImageDatabase,
  readNumberImage,
  writeNumberImage,
  importNumberImages,
} from "./local-number-images";
const a = "11111111-1111-4111-8111-111111111111";
const b = "22222222-2222-4222-8222-222222222222";
const first = changeProfile(readProfileRegistry(null), 0, { type: "create", id: a, name: "甲" });
const registry = changeProfile(first, 1, { type: "create", id: b, name: "乙" });
const one = { registry, id: a };
const two = { registry, id: b };
const custom = {
  number: 7,
  chinese: "彩虹",
  english: "rainbow",
  imageSource: "emoji:🌈",
  action: "天空",
  story: "彩虹",
};
beforeEach(() => localStorage.clear());

it("isolates overrides, export, import and reset from other learners and legacy", async () => {
  localStorage.setItem(NUMBER_CODE_REPOSITORY_STORAGE_KEY, "legacy");
  const left = new LocalStorageNumberCodeRepository({ storage: localStorage, learner: one });
  const right = new LocalStorageNumberCodeRepository({ storage: localStorage, learner: two });
  await left.saveOverride(custom);
  expect((await right.load()).overrides).toHaveLength(0);
  await right.importJson(await left.exportJson());
  await right.restoreAllDefaults();
  expect((await left.load()).overrides[0]?.chinese).toBe("彩虹");
  expect(localStorage.getItem(NUMBER_CODE_REPOSITORY_STORAGE_KEY)).toBe("legacy");
});

it("never resets corrupted scoped overrides even through restore all", async () => {
  const key = learnerStorageKey(registry, a, "number-memory");
  localStorage.setItem(key, '{"schemaVersion":99}');
  const repo = new LocalStorageNumberCodeRepository({ storage: localStorage, learner: one });
  await expect(repo.restoreAllDefaults()).rejects.toThrow();
  await expect(repo.saveOverride(custom)).rejects.toThrow();
  expect(localStorage.getItem(key)).toBe('{"schemaVersion":99}');
});

it("routes every image operation to the scoped database, including batch restore", async () => {
  const open = vi.fn(() => {
    throw new Error("test stops before database open");
  });
  vi.stubGlobal("indexedDB", { open });
  try {
    await expect(readNumberImage(7, one)).rejects.toThrow();
    await expect(writeNumberImage(7, null, two)).rejects.toThrow();
    await expect(importNumberImages([], false, one)).rejects.toThrow();
    expect(open.mock.calls.map((call) => (call as unknown[])[0])).toEqual([
      numberImageDatabase(one),
      numberImageDatabase(two),
      numberImageDatabase(one),
    ]);
    expect(numberImageDatabase(one)).not.toBe(numberImageDatabase(two));
    expect(numberImageDatabase()).toBe("focuslab.personal");
    const archived = { registry: changeProfile(registry, 2, { type: "archive", id: a }), id: a };
    await expect(readNumberImage(7, archived)).rejects.toThrow();
    expect(open).toHaveBeenCalledTimes(3);
  } finally {
    vi.unstubAllGlobals();
  }
});
