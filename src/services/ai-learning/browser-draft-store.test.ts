// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import { validateExistingDraft } from "./browser-draft-store";
const input = {
  draftId: "f41b279b-5d12-4b80-a7f0-6a856f3d6fbb",
  revision: 0,
  content: {
    kind: "flashcards" as const,
    title: "问候",
    items: [{ frontText: "你好", backText: "hello", mnemonicHint: "" }],
  },
};
const saved = { ...input, savedAt: "2026-09-27T12:00:00.000Z" };
describe("persisted draft idempotency", () => {
  it("accepts the same revision and content after reload", () => {
    expect(validateExistingDraft(saved, input)).toEqual(saved);
  });
  it("refuses to overwrite a different revision or content", () => {
    expect(() => validateExistingDraft(saved, { ...input, revision: 1 })).toThrow();
    expect(() =>
      validateExistingDraft(saved, { ...input, content: { ...input.content, title: "变更" } }),
    ).toThrow();
  });
  it("preserves corrupt records by refusing to treat them as absent", () => {
    expect(() => validateExistingDraft({ ...saved, content: null }, input)).toThrow();
  });
});
