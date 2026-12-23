// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import { nextNote, noteSchema, validatePermanentDeletion, type Note } from "./store";
const note: Note = {
  id: "ab722742-5cef-42f0-a68b-6da56778dc10",
  title: "标题",
  body: "正文",
  category: "学习",
  important: false,
  revision: 0,
  updatedAt: "2026-09-10T00:00:00.000Z",
  deleted: false,
};
describe("notebook data rules", () => {
  it("only permits deletion of the exact confirmed trash revision", () => {
    const trash = { ...note, deleted: true, revision: 2 };
    expect(validatePermanentDeletion(trash, trash)).toEqual(trash);
    expect(() => validatePermanentDeletion(note, note)).toThrow("回收站");
    expect(() => validatePermanentDeletion(trash, { ...trash, deleted: false })).toThrow("恢复");
    expect(() => validatePermanentDeletion(trash, { ...trash, revision: 3 })).toThrow("变更");
    expect(() =>
      validatePermanentDeletion(trash, { ...trash, updatedAt: "2026-09-15T00:00:00.000Z" }),
    ).toThrow("变更");
    expect(() => validatePermanentDeletion(trash, undefined)).toThrow("不存在");
  });
  it("increments revision on create and edit", () => {
    const created = nextNote(note);
    expect(created.revision).toBe(1);
    expect(nextNote({ ...created, body: "更新" }, created).revision).toBe(2);
  });
  it("rejects stale edits and missing originals", () => {
    const current = nextNote(note);
    expect(() => nextNote(note, current)).toThrow("其他页面");
    expect(() => nextNote(current)).toThrow("不存在");
  });
  it("validates text limits and keeps markup as plain text", () => {
    expect(noteSchema.safeParse({ ...note, body: "x".repeat(20001) }).success).toBe(false);
    expect(nextNote({ ...note, body: "<script>alert(1)</script>" }).body).toBe(
      "<script>alert(1)</script>",
    );
    expect(nextNote({ ...note, deleted: true }).deleted).toBe(true);
  });
});
