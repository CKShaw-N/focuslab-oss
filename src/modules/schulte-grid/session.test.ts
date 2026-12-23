// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { createSchulteTrainingRecord, createShuffledSchulteGrid } from "./engine";
import { getSchulteTrainingModeStrategy } from "./modes";
import { createInitialSchulteSession, getSchulteElapsedMs, schulteSessionReducer } from "./session";
import type { SchulteSessionState } from "./types";

const standardStrategy = getSchulteTrainingModeStrategy("standard-sequence");

function initialSession(size: 3 | 15 = 3): SchulteSessionState {
  return createInitialSchulteSession(
    size,
    "standard-sequence",
    standardStrategy.createRound(size, () => 0),
  );
}

function startedSession(): SchulteSessionState {
  return schulteSessionReducer(initialSession(), { type: "start", nowMs: 0 });
}

describe("Schulte strategy session", () => {
  it("accepts the correct target and ignores repeated completed clicks", () => {
    const afterOne = schulteSessionReducer(startedSession(), {
      type: "select",
      value: 1,
      nowMs: 800,
    });
    const repeated = schulteSessionReducer(afterOne, {
      type: "select",
      value: 1,
      nowMs: 900,
    });

    expect(afterOne).toMatchObject({ targetIndex: 1, correctClicks: 1, errors: 0 });
    expect(afterOne.clickIntervalsMs).toEqual([800]);
    expect(repeated).toBe(afterOne);
  });

  it("uses the selected strategy when judging a reverse target", () => {
    const strategy = getSchulteTrainingModeStrategy("reverse-sequence");
    const started = schulteSessionReducer(
      createInitialSchulteSession(
        3,
        strategy.id,
        strategy.createRound(3, () => 0),
      ),
      { type: "start", nowMs: 0 },
    );
    const wrong = schulteSessionReducer(started, { type: "select", value: 1, nowMs: 200 });
    const correct = schulteSessionReducer(wrong, { type: "select", value: 9, nowMs: 400 });

    expect(wrong).toMatchObject({ targetIndex: 0, errors: 1 });
    expect(correct).toMatchObject({ targetIndex: 1, correctClicks: 1 });
  });

  it("records the target position of every incorrect click", () => {
    const state = schulteSessionReducer(startedSession(), {
      type: "select",
      value: 3,
      nowMs: 500,
    });

    expect(state).toMatchObject({ targetIndex: 0, correctClicks: 0, errors: 1 });
    expect(state.errorTargetIndexes).toEqual([0]);
  });

  it("pauses elapsed time, counts interruptions, and resumes without counting the pause", () => {
    const afterOne = schulteSessionReducer(startedSession(), {
      type: "select",
      value: 1,
      nowMs: 1000,
    });
    const paused = schulteSessionReducer(afterOne, { type: "pause", nowMs: 1500 });
    const ignoredWhilePaused = schulteSessionReducer(paused, {
      type: "select",
      value: 2,
      nowMs: 2000,
    });
    const resumed = schulteSessionReducer(paused, { type: "resume", nowMs: 2500 });
    const afterTwo = schulteSessionReducer(resumed, {
      type: "select",
      value: 2,
      nowMs: 3000,
    });

    expect(ignoredWhilePaused).toBe(paused);
    expect(paused.interruptionCount).toBe(1);
    expect(getSchulteElapsedMs(paused, 2400)).toBe(1500);
    expect(getSchulteElapsedMs(afterTwo, 3000)).toBe(2000);
    expect(afterTwo.clickIntervalsMs).toEqual([1000, 1000]);
  });

  it("resets all progress with a newly supplied strategy round", () => {
    const progressed = schulteSessionReducer(startedSession(), {
      type: "select",
      value: 1,
      nowMs: 1000,
    });
    const reverseStrategy = getSchulteTrainingModeStrategy("reverse-sequence");
    const reset = schulteSessionReducer(progressed, {
      type: "reset",
      size: 3,
      mode: reverseStrategy.id,
      round: reverseStrategy.createRound(3, () => 0),
    });

    expect(reset).toMatchObject({
      status: "ready",
      mode: "reverse-sequence",
      targetIndex: 0,
      errors: 0,
      correctClicks: 0,
    });
    expect(reset.targets[0]?.value).toBe(9);
  });

  it("completes and creates validated result statistics", () => {
    let state = startedSession();
    for (let value = 1; value <= 9; value += 1) {
      state = schulteSessionReducer(state, {
        type: "select",
        value,
        nowMs: value * 1000,
      });
    }
    const record = createSchulteTrainingRecord(state, "record-1", "1970-01-01T00:00:09.000Z");

    expect(state.status).toBe("completed");
    expect(record).toMatchObject({
      mode: "standard-sequence",
      durationMs: 9000,
      errors: 0,
      accuracy: 100,
      averageClickMs: 1000,
      slowestClickMs: 1000,
      targetSequence: [1, 2, 3, 4, 5, 6, 7, 8, 9],
    });
  });

  it("generates each required number exactly once", () => {
    const grid = createShuffledSchulteGrid(6, () => 0.25);
    expect(grid).toHaveLength(36);
    expect([...grid].sort((left, right) => left - right)).toEqual(
      Array.from({ length: 36 }, (_, index) => index + 1),
    );
  });

  it.each([
    [8, 64],
    [10, 100],
    [15, 225],
  ] as const)("generates a complete %s×%s range without duplicates", (size, count) => {
    const grid = createShuffledSchulteGrid(size, () => 0.4);
    expect(grid).toHaveLength(count);
    expect(new Set(grid).size).toBe(count);
    expect(Math.min(...grid)).toBe(1);
    expect(Math.max(...grid)).toBe(count);
  });

  it("completes and validates a 15×15 session", () => {
    let state = schulteSessionReducer(initialSession(15), { type: "start", nowMs: 0 });
    for (let value = 1; value <= 225; value += 1) {
      state = schulteSessionReducer(state, { type: "select", value, nowMs: value });
    }

    const record = createSchulteTrainingRecord(state, "record-225", "1970-01-01T00:00:00.225Z");
    expect(state.status).toBe("completed");
    expect(record.gridOrder).toHaveLength(225);
    expect(record.correctClicks).toBe(225);
    expect(record.durationMs).toBe(225);
  });
});
