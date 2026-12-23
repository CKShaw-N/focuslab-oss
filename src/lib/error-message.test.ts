// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import { z } from "zod";

import { errorMessage } from "./error-message";

describe("errorMessage", () => {
  it("returns the first Zod issue instead of a JSON dump", () => {
    const result = z.string().min(2, "至少两个字").safeParse("a");
    expect(result.success).toBe(false);
    expect(errorMessage(result.error, "失败")).toBe("至少两个字");
  });

  it("translates Zod's default messages to Chinese", () => {
    const result = z.number().min(1).safeParse(0);
    expect(result.success).toBe(false);
    const message = errorMessage(result.error, "失败");
    expect(message).not.toMatch(/^\[/);
    expect(message).toMatch(/[\u4e00-\u9fff]/);
  });

  it("keeps ordinary error messages and falls back for non-errors", () => {
    expect(errorMessage(new Error("保存失败"), "x")).toBe("保存失败");
    expect(errorMessage("boom", "操作失败")).toBe("操作失败");
    expect(errorMessage(new Error("  "), "操作失败")).toBe("操作失败");
  });
});
