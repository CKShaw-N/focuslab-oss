// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { getSchulteTrainingModeStrategy } from "./modes";
import type {
  SchulteGridSize,
  SchulteSessionAction,
  SchulteSessionState,
  SchulteTrainingMode,
  SchulteTrainingRound,
} from "./types";

export function createInitialSchulteSession(
  size: SchulteGridSize,
  mode: SchulteTrainingMode,
  round: SchulteTrainingRound,
): SchulteSessionState {
  const expectedCount = size * size;
  if (round.cells.length !== expectedCount || round.targets.length !== expectedCount) {
    throw new Error("A Schulte training round must provide one cell and target per grid position");
  }
  return Object.freeze({
    status: "ready",
    size,
    mode,
    cells: Object.freeze([...round.cells]),
    targets: Object.freeze([...round.targets]),
    targetIndex: 0,
    errors: 0,
    errorTargetIndexes: Object.freeze([]),
    interruptionCount: 0,
    correctClicks: 0,
    clickIntervalsMs: Object.freeze([]),
    sessionStartedAtMs: null,
    runStartedAtMs: null,
    lastCorrectAtMs: null,
    elapsedBeforeRunMs: 0,
    feedback: "idle",
  });
}

function elapsedAt(state: SchulteSessionState, nowMs: number): number {
  if (state.status !== "running" || state.runStartedAtMs === null) {
    return state.elapsedBeforeRunMs;
  }
  return state.elapsedBeforeRunMs + Math.max(0, nowMs - state.runStartedAtMs);
}

export function getSchulteElapsedMs(state: SchulteSessionState, nowMs: number): number {
  return elapsedAt(state, nowMs);
}

export function schulteSessionReducer(
  state: SchulteSessionState,
  action: SchulteSessionAction,
): SchulteSessionState {
  if (action.type === "reset") {
    return createInitialSchulteSession(action.size, action.mode, action.round);
  }

  if (action.type === "start" && state.status === "ready") {
    return Object.freeze({
      ...state,
      status: "running",
      sessionStartedAtMs: action.nowMs,
      runStartedAtMs: action.nowMs,
      lastCorrectAtMs: 0,
      feedback: "idle",
    });
  }

  if (action.type === "pause" && state.status === "running") {
    return Object.freeze({
      ...state,
      status: "paused",
      elapsedBeforeRunMs: elapsedAt(state, action.nowMs),
      runStartedAtMs: null,
      interruptionCount:
        action.countsAsInterruption === false
          ? state.interruptionCount
          : state.interruptionCount + 1,
      feedback: "idle",
    });
  }

  if (action.type === "resume" && state.status === "paused") {
    return Object.freeze({
      ...state,
      status: "running",
      runStartedAtMs: action.nowMs,
      feedback: "idle",
    });
  }

  if (action.type !== "select" || state.status !== "running") return state;
  const completedValues = state.targets.slice(0, state.targetIndex).map((target) => target.value);
  if (completedValues.includes(action.value)) return state;

  const target = state.targets[state.targetIndex];
  if (!target) return state;
  const strategy = getSchulteTrainingModeStrategy(state.mode);
  if (!strategy.isCorrect(action.value, target)) {
    return Object.freeze({
      ...state,
      errors: state.errors + 1,
      errorTargetIndexes: Object.freeze([...state.errorTargetIndexes, state.targetIndex]),
      feedback: "incorrect",
    });
  }

  const elapsed = elapsedAt(state, action.nowMs);
  const previousClickAt = state.lastCorrectAtMs ?? 0;
  const interval = Math.max(0, elapsed - previousClickAt);
  const intervals = Object.freeze([...state.clickIntervalsMs, interval]);
  const correctClicks = state.correctClicks + 1;
  const completed = correctClicks === state.targets.length;

  return Object.freeze({
    ...state,
    status: completed ? "completed" : "running",
    targetIndex: state.targetIndex + 1,
    correctClicks,
    clickIntervalsMs: intervals,
    lastCorrectAtMs: elapsed,
    runStartedAtMs: completed ? null : state.runStartedAtMs,
    elapsedBeforeRunMs: completed ? elapsed : state.elapsedBeforeRunMs,
    feedback: "correct",
  });
}
