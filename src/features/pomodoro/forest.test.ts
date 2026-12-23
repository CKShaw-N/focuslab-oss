// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import {
  FOCUS_THEME_STORAGE_KEY,
  FOREST_STORAGE_KEY,
  collectionTotal,
  readFocusTheme,
  readForest,
  saveFocusTheme,
  syncForest,
  treeStage,
  treesToday,
} from "./forest";

function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    values,
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  };
}

const at = (day: string) => new Date(`${day}T10:00:00`).getTime();

describe("focus collection", () => {
  it("counts earlier rounds as trees, then adds one item per new round", () => {
    const storage = memoryStorage();
    syncForest(storage, 3, at("2026-12-21"));
    syncForest(storage, 4, at("2026-12-22"));
    const forest = syncForest(storage, 6, at("2026-12-22"));
    expect(collectionTotal(forest)).toBe(6);
    expect(treesToday(forest, at("2026-12-22"))).toBe(3);
    expect(treesToday(forest, at("2026-12-23"))).toBe(0);
  });

  it("puts rounds on the shelf of the chosen theme", () => {
    const storage = memoryStorage();
    syncForest(storage, 0, at("2026-12-22"));
    syncForest(storage, 1, at("2026-12-22"), "tree");
    const forest = syncForest(storage, 3, at("2026-12-22"), "planet");
    expect(collectionTotal(forest, "tree")).toBe(1);
    expect(collectionTotal(forest, "planet")).toBe(2);
    expect(treesToday(forest, at("2026-12-22"), "planet")).toBe(2);
  });

  it("moves a first-version forest to the new shape without losing trees", () => {
    const storage = memoryStorage({
      [FOREST_STORAGE_KEY]: JSON.stringify({
        schemaVersion: 1,
        seenCompleted: 2,
        total: 5,
        days: { "2026-12-22": 2 },
      }),
    });
    const forest = syncForest(storage, 2, at("2026-12-22"), "planet");
    expect(forest.schemaVersion).toBe(2);
    expect(collectionTotal(forest, "tree")).toBe(5);
    expect(JSON.parse(storage.values.get(FOREST_STORAGE_KEY)!).schemaVersion).toBe(2);
  });

  it("follows a cleared timer without losing items", () => {
    const storage = memoryStorage();
    syncForest(storage, 5, at("2026-12-22"));
    syncForest(storage, 0, at("2026-12-22"));
    expect(collectionTotal(syncForest(storage, 1, at("2026-12-22")))).toBe(6);
  });

  it("ignores damaged storage", () => {
    expect(readForest(memoryStorage({ [FOREST_STORAGE_KEY]: "{bad" }))).toBeNull();
  });

  it("remembers the theme, defaulting to trees", () => {
    const storage = memoryStorage();
    expect(readFocusTheme(storage)).toBe("tree");
    saveFocusTheme(storage, "planet");
    expect(readFocusTheme(storage)).toBe("planet");
    expect(readFocusTheme(memoryStorage({ [FOCUS_THEME_STORAGE_KEY]: "dragon" }))).toBe("tree");
  });

  it("grows in stages", () => {
    expect([0, 0.1, 0.3, 0.6, 0.9, 1].map(treeStage)).toEqual([0, 1, 2, 3, 3, 4]);
  });
});
