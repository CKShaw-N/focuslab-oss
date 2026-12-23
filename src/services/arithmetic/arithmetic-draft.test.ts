// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  loadArithmeticDraft,
  saveArithmeticDraft,
  downloadArithmeticDraft,
  ARITHMETIC_DRAFT_KEY,
} from "./arithmetic-draft";

describe("arithmetic draft recovery", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());
  it("returns null for a new browser", () => expect(loadArithmeticDraft()).toBeNull());
  it("downloads the exact corrupt text without deleting it and releases the URL", async () => {
    localStorage.setItem(ARITHMETIC_DRAFT_KEY, "broken私人笔记");
    const create = vi.fn().mockReturnValue("blob:backup");
    const revoke = vi.fn();
    vi.stubGlobal("URL", { createObjectURL: create, revokeObjectURL: revoke });
    const click = vi.spyOn(HTMLAnchorElement.prototype, "click").mockImplementation(() => {});
    vi.useFakeTimers();
    try {
      downloadArithmeticDraft();
      expect(create).toHaveBeenCalledWith(expect.any(Blob));
      const reader = new FileReader();
      const content = new Promise((resolve) => {
        reader.onload = () => resolve(reader.result);
      });
      const blob: unknown = create.mock.calls[0]?.[0];
      if (!(blob instanceof Blob)) throw new Error("Missing backup blob");
      reader.readAsText(blob);
      vi.advanceTimersByTime(1000);
      expect(revoke).toHaveBeenCalledWith("blob:backup");
      vi.useRealTimers();
      expect(await content).toBe("broken私人笔记");
      expect(click).toHaveBeenCalledOnce();
      expect(localStorage.getItem(ARITHMETIC_DRAFT_KEY)).toBe("broken私人笔记");
      expect(document.querySelector("a[download]")).toBeNull();
    } finally {
      vi.useRealTimers();
      vi.unstubAllGlobals();
    }
  });
  it("preserves corrupt data instead of overwriting it", () => {
    localStorage.setItem(ARITHMETIC_DRAFT_KEY, "broken");
    expect(() => loadArithmeticDraft()).toThrow();
    expect(localStorage.getItem(ARITHMETIC_DRAFT_KEY)).toBe("broken");
  });
  it("rejects invalid drafts without changing the saved copy", () => {
    localStorage.setItem(ARITHMETIC_DRAFT_KEY, "original");
    expect(() => saveArithmeticDraft({ version: 1, note: "x".repeat(2001) })).toThrow();
    expect(localStorage.getItem(ARITHMETIC_DRAFT_KEY)).toBe("original");
  });
});
