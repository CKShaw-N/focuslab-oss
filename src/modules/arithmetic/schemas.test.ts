// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { DEFAULT_ARITHMETIC_SETTINGS } from "./constants";
import { arithmeticQuestionSchema, arithmeticSettingsSchema } from "./schemas";

describe("arithmetic schemas", () => {
  it("rejects inverted operand ranges and unknown settings", () => {
    expect(
      arithmeticSettingsSchema.safeParse({
        ...DEFAULT_ARITHMETIC_SETTINGS,
        minOperand: 20,
        maxOperand: 10,
      }).success,
    ).toBe(false);
    expect(
      arithmeticSettingsSchema.safeParse({ ...DEFAULT_ARITHMETIC_SETTINGS, extra: true }).success,
    ).toBe(false);
  });

  it("rejects zero divisors and remainders on non-division questions", () => {
    const base = {
      id: "q-1",
      left: 8,
      right: 0,
      answer: { value: 0, remainder: null },
      prompt: "8 ÷ 0 = ?",
      hint: "提示",
      difficulty: 1,
    };
    expect(arithmeticQuestionSchema.safeParse({ ...base, operation: "divide" }).success).toBe(
      false,
    );
    expect(
      arithmeticQuestionSchema.safeParse({
        ...base,
        operation: "add",
        right: 2,
        answer: { value: 10, remainder: 1 },
      }).success,
    ).toBe(false);
  });
});
