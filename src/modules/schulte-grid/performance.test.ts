// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { getSchulteTrainingModeStrategy } from "./modes";

describe("large Schulte grid performance", () => {
  it("creates repeated 15×15 rounds within a generous interaction budget", () => {
    const strategy = getSchulteTrainingModeStrategy("standard-sequence");
    const startedAt = performance.now();

    for (let iteration = 0; iteration < 100; iteration += 1) {
      const round = strategy.createRound(15, Math.random);
      expect(round.cells).toHaveLength(225);
      expect(new Set(round.cells.map((cell) => cell.value))).toHaveLength(225);
    }

    expect(performance.now() - startedAt).toBeLessThan(1_000);
  });
});
