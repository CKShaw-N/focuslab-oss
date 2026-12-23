// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import { changeProfile, learnerStorageKey, readProfileRegistry } from "./profiles";

const a = "11111111-1111-4111-8111-111111111111";
const b = "22222222-2222-4222-8222-222222222222";
function initial() {
  return changeProfile(readProfileRegistry(null), 0, { type: "create", id: a, name: "小明" });
}
describe("local learner profile rules", () => {
  it("creates trimmed nicknames without mutating the prior registry", () => {
    const before = readProfileRegistry(null);
    const after = changeProfile(before, 0, { type: "create", id: a, name: " 小明 " });
    expect(before.profiles).toEqual([]);
    expect(after).toMatchObject({ revision: 1, profiles: [{ name: "小明", archived: false }] });
  });
  it("rejects corrupt, empty, future and unexpected personal data", () => {
    for (const raw of [
      "",
      "broken",
      '{"version":2}',
      JSON.stringify({ ...initial(), birthDate: "2016-01-01" }),
    ]) {
      expect(() => readProfileRegistry(raw)).toThrow();
    }
  });
  it("rejects stale revisions, missing profiles, duplicate names and ids", () => {
    const state = initial();
    expect(() => changeProfile(state, 0, { type: "rename", id: a, name: "新名" })).toThrow();
    expect(() => changeProfile(state, 1, { type: "rename", id: b, name: "新名" })).toThrow();
    expect(() => changeProfile(state, 1, { type: "create", id: b, name: "小明" })).toThrow();
    expect(() => changeProfile(state, 1, { type: "create", id: a, name: "小红" })).toThrow();
  });
  it("rename and archive preserve the identity; restore reuses the same namespace", () => {
    const state = initial();
    const key = learnerStorageKey(state, a, "notebook");
    const renamed = changeProfile(state, 1, { type: "rename", id: a, name: "小红" });
    expect(learnerStorageKey(renamed, a, "notebook")).toBe(key);
    const archived = changeProfile(renamed, 2, { type: "archive", id: a });
    expect(archived.profiles).toHaveLength(1);
    expect(() => learnerStorageKey(archived, a, "notebook")).toThrow();
    const restored = changeProfile(archived, 3, { type: "restore", id: a });
    expect(learnerStorageKey(restored, a, "notebook")).toBe(key);
  });
  it("separates learners and modules and never falls back to shared keys", () => {
    const state = changeProfile(initial(), 1, { type: "create", id: b, name: "小红" });
    const keys = [
      learnerStorageKey(state, a, "notebook"),
      learnerStorageKey(state, b, "notebook"),
      learnerStorageKey(state, a, "flashcards"),
    ];
    expect(new Set(keys).size).toBe(3);
    expect(() => learnerStorageKey(state, "", "notebook")).toThrow();
    expect(() => learnerStorageKey(readProfileRegistry(null), a, "notebook")).toThrow();
  });
  it("bounds registry capacity and refuses revision overflow", () => {
    let state = readProfileRegistry(null);
    for (let n = 0; n < 20; n++)
      state = changeProfile(state, n, {
        type: "create",
        id: `00000000-0000-4000-8000-${String(n).padStart(12, "0")}`,
        name: `档案${n}`,
      });
    expect(() => changeProfile(state, 20, { type: "create", id: a, name: "额外" })).toThrow();
    expect(() =>
      changeProfile({ ...initial(), revision: Number.MAX_SAFE_INTEGER }, Number.MAX_SAFE_INTEGER, {
        type: "archive",
        id: a,
      }),
    ).toThrow();
  });
});
