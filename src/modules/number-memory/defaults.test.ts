// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { SYSTEM_NUMBER_CODES, resolveNumberCodes } from "./defaults";

describe("system number codes", () => {
  it("provides a complete and unique 0 through 99 default set", () => {
    expect(SYSTEM_NUMBER_CODES).toHaveLength(100);
    expect(SYSTEM_NUMBER_CODES.map((code) => code.number)).toEqual(
      Array.from({ length: 100 }, (_, index) => index),
    );
    expect(new Set(SYSTEM_NUMBER_CODES.map((code) => code.imageSource)).size).toBe(100);
  });

  it("keeps system defaults separate from custom overrides", () => {
    const resolved = resolveNumberCodes([
      {
        number: 7,
        chinese: "彩虹",
        english: "rainbow",
        imageSource: "emoji:🌈",
        action: "跨过天空",
        story: "一道彩虹跨过天空。",
        updatedAt: "2026-07-16T02:00:00.000Z",
      },
    ]);
    expect(resolved[7]).toMatchObject({ chinese: "彩虹", source: "custom" });
    expect(SYSTEM_NUMBER_CODES[7]).not.toMatchObject({ chinese: "彩虹" });
  });
});
