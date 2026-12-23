// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import {
  exportPalaces,
  deletePalace,
  importPalaceReply,
  parsePalaceReply,
  loadPalaces,
  mergePalaces,
  PALACE_KEY,
  parsePalaceBackup,
  savePalace,
  savePalaceRecord,
  type Palace,
} from "./palace";
const palace: Palace = {
  id: "4f91a3bb-e4c4-44e9-8f96-88ca42b357de",
  revision: 0,
  title: "房间",
  places: [
    { name: "门口", content: "苹果", association: "巨大的苹果守门" },
    { name: "窗边", content: "书", association: "" },
  ],
};
function storage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
}
describe("memory palace storage", () => {
  it("keeps the newest 500 records instead of failing once the history is full", () => {
    const store = storage();
    const records = Array.from({ length: 500 }, (_, index) => ({
      id: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
      palaceId: palace.id,
      title: palace.title,
      completedAt: new Date(Date.UTC(2026, 0, 1, 0, index)).toISOString(),
      seconds: 10,
      recalled: [true, false],
    }));
    store.setItem(PALACE_KEY, JSON.stringify({ schemaVersion: 1, palaces: [], records }));
    const next = savePalaceRecord(store, {
      ...records[0]!,
      id: "ca16b36a-5320-443d-a0a0-c655020a5639",
      completedAt: "2026-09-29T00:00:00.000Z",
    });
    expect(next.records).toHaveLength(500);
    expect(next.records.at(-1)?.id).toBe("ca16b36a-5320-443d-a0a0-c655020a5639");
    expect(next.records.some((record) => record.id === records[0]!.id)).toBe(false);
  });
  it("deletes only an unchanged palace and preserves historical results", () => {
    const store = storage();
    const saved = savePalace(store, palace).palaces[0]!;
    savePalaceRecord(store, {
      id: "ca16b36a-5320-443d-a0a0-c655020a5639",
      palaceId: palace.id,
      title: palace.title,
      completedAt: "2026-09-29T00:00:00.000Z",
      seconds: 10,
      recalled: [true, false],
    });
    const backup = parsePalaceBackup(exportPalaces(loadPalaces(store)));
    const deleted = deletePalace(store, saved);
    expect(deleted.palaces).toHaveLength(0);
    expect(deleted.records).toHaveLength(1);
    const restored = mergePalaces(store, backup);
    expect(restored.palaces).toHaveLength(1);
    expect(restored.records).toHaveLength(1);
  });
  it("rejects stale, missing and corrupt deletion targets without changing data", () => {
    const store = storage();
    const saved = savePalace(store, palace).palaces[0]!;
    savePalace(store, { ...saved, title: "新版本" });
    const before = store.getItem(PALACE_KEY);
    expect(() => deletePalace(store, saved)).toThrow();
    expect(() =>
      deletePalace(store, { ...saved, id: "ca16b36a-5320-443d-a0a0-c655020a5639" }),
    ).toThrow();
    expect(store.getItem(PALACE_KEY)).toBe(before);
    store.setItem(PALACE_KEY, "broken");
    expect(() => deletePalace(store, saved)).toThrow();
    expect(store.getItem(PALACE_KEY)).toBe("broken");
  });
  const reply = JSON.stringify({
    kind: "memory-palace",
    title: palace.title,
    places: palace.places,
  });
  it("imports reviewed replies once and accepts fenced JSON", () => {
    const store = storage();
    expect(parsePalaceReply("```json\n" + reply + "\n```").places).toHaveLength(2);
    importPalaceReply(store, palace.id, reply);
    importPalaceReply(store, palace.id, reply);
    expect(loadPalaces(store).palaces).toHaveLength(1);
    expect(loadPalaces(store).palaces[0]?.revision).toBe(1);
  });
  it("never overwrites a locally edited AI palace", () => {
    const store = storage();
    importPalaceReply(store, palace.id, reply);
    savePalace(store, { ...palace, revision: 1, title: "本地编辑" });
    const before = store.getItem(PALACE_KEY);
    expect(() => importPalaceReply(store, palace.id, reply)).toThrow();
    expect(store.getItem(PALACE_KEY)).toBe(before);
  });
  it("rejects malformed AI content and preserves corrupt data", () => {
    const store = storage();
    expect(() =>
      importPalaceReply(store, palace.id, reply.replace('"memory-palace"', '"note"')),
    ).toThrow();
    expect(store.getItem(PALACE_KEY)).toBeNull();
    store.setItem(PALACE_KEY, "broken");
    expect(() => importPalaceReply(store, palace.id, reply)).toThrow();
    expect(store.getItem(PALACE_KEY)).toBe("broken");
  });
  it("validates and saves a versioned route", () => {
    const store = storage();
    expect(savePalace(store, palace).palaces[0]?.revision).toBe(1);
    expect(loadPalaces(store).palaces[0]?.places).toEqual(palace.places);
  });
  it("rejects stale edits without replacing saved content", () => {
    const store = storage();
    savePalace(store, palace);
    expect(() => savePalace(store, { ...palace, title: "stale" })).toThrow();
    expect(loadPalaces(store).palaces[0]?.title).toBe("房间");
  });
  it("keeps corrupt and future-version data intact", () => {
    for (const raw of ["broken", '{"schemaVersion":99}']) {
      const store = storage();
      store.setItem(PALACE_KEY, raw);
      expect(() => savePalace(store, palace)).toThrow();
      expect(store.getItem(PALACE_KEY)).toBe(raw);
    }
  });
  it("deduplicates saved results", () => {
    const store = storage();
    savePalace(store, palace);
    const result = {
      id: "ca16b36a-5320-443d-a0a0-c655020a5639",
      palaceId: palace.id,
      title: palace.title,
      completedAt: "2026-09-29T00:00:00.000Z",
      seconds: 30,
      recalled: [true, false],
    };
    savePalaceRecord(store, result);
    savePalaceRecord(store, result);
    expect(loadPalaces(store).records).toHaveLength(1);
  });
  it("round-trips backups and preserves local same-id routes", () => {
    const store = storage();
    const data = savePalace(store, palace);
    const backup = parsePalaceBackup(exportPalaces(data));
    backup.palaces[0]!.title = "incoming";
    const next = mergePalaces(store, backup);
    expect(next.palaces).toHaveLength(1);
    expect(next.palaces[0]?.title).toBe("房间");
  });
  it("rejects empty locations and failed storage writes", () => {
    const store = storage();
    expect(() =>
      savePalace(store, { ...palace, places: [{ name: "地点", content: "", association: "" }] }),
    ).toThrow();
    expect(() =>
      savePalace(
        {
          getItem: () => null,
          setItem: () => {
            throw new Error("quota");
          },
        },
        palace,
      ),
    ).toThrow("quota");
  });
});
