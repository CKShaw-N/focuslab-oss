// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { analyzeSchulteSession } from "./analysis";
import { getSchulteTrainingModeStrategy } from "./modes";
import { createInitialSchulteSession, schulteSessionReducer } from "./session";

describe("Schulte training analysis", () => {
  it("compares session halves and groups errors by target position", () => {
    const strategy = getSchulteTrainingModeStrategy("standard-sequence");
    let state = schulteSessionReducer(
      createInitialSchulteSession(
        3,
        strategy.id,
        strategy.createRound(3, () => 0),
      ),
      { type: "start", nowMs: 0 },
    );
    state = schulteSessionReducer(state, { type: "select", value: 9, nowMs: 100 });
    state = schulteSessionReducer(state, { type: "select", value: 8, nowMs: 200 });
    state = schulteSessionReducer(state, { type: "select", value: 1, nowMs: 1000 });
    state = schulteSessionReducer(state, { type: "pause", nowMs: 1000 });
    state = schulteSessionReducer(state, { type: "resume", nowMs: 2000 });
    const correctClickTimes = [3000, 4000, 5000, 6000, 8000, 10000, 12000, 14000];
    for (let value = 2; value <= 9; value += 1) {
      state = schulteSessionReducer(state, {
        type: "select",
        value,
        nowMs: correctClickTimes[value - 2]!,
      });
    }

    const analysis = analyzeSchulteSession(state);
    expect(analysis.firstHalfAverageMs).toBe(1000);
    expect(analysis.secondHalfAverageMs).toBe(2000);
    expect(analysis.fatigueTrend).toBe("slower");
    expect(analysis.errorPositions).toEqual([{ targetIndex: 0, targetLabel: "数字 1", errors: 2 }]);
    expect(analysis.interruptionCount).toBe(1);
  });

  it("describes a stable pace without making a diagnosis", () => {
    const strategy = getSchulteTrainingModeStrategy("standard-sequence");
    let state = schulteSessionReducer(
      createInitialSchulteSession(
        3,
        strategy.id,
        strategy.createRound(3, () => 0),
      ),
      { type: "start", nowMs: 0 },
    );
    for (let value = 1; value <= 9; value += 1) {
      state = schulteSessionReducer(state, { type: "select", value, nowMs: value * 1000 });
    }

    const analysis = analyzeSchulteSession(state);
    const result = strategy.createResult(analysis);
    expect(analysis.fatigueTrend).toBe("stable");
    expect(result.summary).toContain("节奏基本稳定");
    expect(result.summary).not.toMatch(/诊断|疾病/);
  });
});
