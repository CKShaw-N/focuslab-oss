// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import { exportBackup, mergeBackup, parseBackup, MAX_BACKUP_BYTES } from "./backup";
import type { Note } from "./store";
const note: Note = {
  id: "ab722742-5cef-42f0-a68b-6da56778dc10",
  title: "计划",
  body: "复习89",
  category: "学习",
  important: true,
  revision: 8,
  updatedAt: "2026-09-10T00:00:00.000Z",
  deleted: false,
};
describe("notebook backup", () => {
  it("roundtrips all fields including trash and plain text", () => {
    const notes = [{ ...note, deleted: true, body: "<script>text</script>" }];
    expect(parseBackup(exportBackup(notes))).toEqual(notes);
  });
  it("rejects malformed, unknown versions, duplicate IDs and invalid fields", () => {
    const valid = JSON.parse(exportBackup([note]));
    for (const value of [
      "{",
      JSON.stringify({ ...valid, version: 2 }),
      JSON.stringify({ ...valid, notes: [note, note] }),
      JSON.stringify({ ...valid, notes: [{ ...note, body: "x".repeat(20001) }] }),
      JSON.stringify({ ...valid, extra: true }),
    ])
      expect(() => parseBackup(value)).toThrow();
  });
  it("preserves existing records including trash and resets new revisions", () => {
    const local = { ...note, deleted: true, body: "本地更新" };
    const extra = { ...note, id: "bb722742-5cef-42f0-a68b-6da56778dc10" };
    const result = mergeBackup([local], [note, extra]);
    expect(result.skipped).toBe(1);
    expect(result.notes[0]).toEqual(local);
    expect(result.added).toEqual([{ ...extra, revision: 1 }]);
    expect(mergeBackup(result.notes, [note, extra]).added).toHaveLength(0);
  });
  it("rejects oversized files", () => {
    expect(() => parseBackup(" ".repeat(MAX_BACKUP_BYTES + 1))).toThrow("32MB");
  });
  it("rejects merged capacity overflow before changing input", () => {
    const current = Array.from({ length: 1000 }, (_, index) => ({
      ...note,
      id: `ab722742-5cef-42f0-a68b-${String(index).padStart(12, "0")}`,
    }));
    expect(() => mergeBackup(current, [note])).toThrow("1000");
    expect(current).toHaveLength(1000);
  });
});
