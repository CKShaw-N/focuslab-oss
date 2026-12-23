// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { createArithmeticDifficultyState, updateArithmeticDifficulty } from "./difficulty";

describe("arithmetic adaptive difficulty", () => {
  it("raises one level after five consecutive correct answers", () => {
    let state = createArithmeticDifficultyState(2);
    for (let index = 0; index < 5; index += 1) {
      state = updateArithmeticDifficulty(state, true);
    }
    expect(state).toEqual({ level: 3, correctStreak: 0, wrongStreak: 0 });
  });

  it("lowers one level after three consecutive wrong answers", () => {
    let state = createArithmeticDifficultyState(4);
    for (let index = 0; index < 3; index += 1) {
      state = updateArithmeticDifficulty(state, false);
    }
    expect(state).toEqual({ level: 3, correctStreak: 0, wrongStreak: 0 });
  });

  it("resets the opposite streak and respects both bounds", () => {
    let minimum = createArithmeticDifficultyState(1);
    for (let index = 0; index < 3; index += 1) minimum = updateArithmeticDifficulty(minimum, false);
    expect(minimum.level).toBe(1);

    let maximum = createArithmeticDifficultyState(5);
    maximum = updateArithmeticDifficulty(maximum, false);
    maximum = updateArithmeticDifficulty(maximum, true);
    expect(maximum.wrongStreak).toBe(0);
    for (let index = 1; index < 5; index += 1) maximum = updateArithmeticDifficulty(maximum, true);
    expect(maximum.level).toBe(5);
  });
});
