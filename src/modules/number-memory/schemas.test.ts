// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { numberCodeImageSourceSchema, numberSequenceAnswerSchema } from "./schemas";

describe("number memory schemas", () => {
  it("accepts HTTPS, local assets, and controlled emoji resources", () => {
    expect(numberCodeImageSourceSchema.parse("https://example.com/code.webp")).toBeTruthy();
    expect(numberCodeImageSourceSchema.parse("/assets/number-codes/07.png")).toBeTruthy();
    expect(numberCodeImageSourceSchema.parse("emoji:⚽🕯️")).toBeTruthy();
  });

  it("rejects unsafe or unrecognized image resources", () => {
    expect(numberCodeImageSourceSchema.safeParse("http://example.com/code.png").success).toBe(
      false,
    );
    expect(numberCodeImageSourceSchema.safeParse("../code.png").success).toBe(false);
    expect(
      numberCodeImageSourceSchema.safeParse(`https://example.com/${"a".repeat(2049)}`).success,
    ).toBe(false);
  });

  it("parses bounded sequence answers", () => {
    expect(numberSequenceAnswerSchema.parse("01, 22 99")).toEqual([1, 22, 99]);
    expect(numberSequenceAnswerSchema.safeParse("100 2").success).toBe(false);
  });
});
