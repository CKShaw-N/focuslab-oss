// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { analyzeSchulteSession } from "./analysis";
import {
  schulteCompletedAtSchema,
  schulteGridSizeSchema,
  schulteRecordIdSchema,
  schulteTrainingRecordSchema,
} from "./schemas";
import type {
  RandomSource,
  SchulteGridSize,
  SchulteSessionState,
  SchulteTrainingRecord,
} from "./types";

export function createShuffledSchulteGrid(
  sizeInput: unknown,
  random: RandomSource = Math.random,
): readonly number[] {
  const size = schulteGridSizeSchema.parse(sizeInput);
  const cells = Array.from({ length: size * size }, (_, index) => index + 1);

  for (let index = cells.length - 1; index > 0; index -= 1) {
    const randomValue = random();
    if (!Number.isFinite(randomValue) || randomValue < 0 || randomValue >= 1) {
      throw new Error("Random source must return a finite number from 0 up to 1");
    }
    const targetIndex = Math.floor(randomValue * (index + 1));
    [cells[index], cells[targetIndex]] = [cells[targetIndex]!, cells[index]!];
  }

  return Object.freeze(cells);
}

export function calculateSchulteAccuracy(correctClicks: number, errors: number): number {
  const attempts = correctClicks + errors;
  return attempts === 0 ? 0 : Math.round((correctClicks / attempts) * 10_000) / 100;
}

export function calculateAverage(values: readonly number[]): number {
  if (values.length === 0) return 0;
  return Math.round(values.reduce((total, value) => total + value, 0) / values.length);
}

export function createSchulteTrainingRecord(
  state: SchulteSessionState,
  idInput: unknown,
  completedAtInput: unknown,
): SchulteTrainingRecord {
  if (state.status !== "completed" || state.sessionStartedAtMs === null) {
    throw new Error("Only a completed Schulte session can be saved");
  }

  const id = schulteRecordIdSchema.parse(idInput);
  const completedAt = schulteCompletedAtSchema.parse(completedAtInput);
  const analysis = analyzeSchulteSession(state);
  const record = schulteTrainingRecordSchema.parse({
    id,
    moduleId: "schulte-grid",
    mode: state.mode,
    gridSize: state.size,
    gridOrder: state.cells.map((cell) => cell.value),
    startedAt: new Date(state.sessionStartedAtMs).toISOString(),
    completedAt,
    durationMs: state.elapsedBeforeRunMs,
    errors: state.errors,
    correctClicks: state.correctClicks,
    accuracy: calculateSchulteAccuracy(state.correctClicks, state.errors),
    averageClickMs: calculateAverage(state.clickIntervalsMs),
    slowestClickMs: Math.max(...state.clickIntervalsMs, 0),
    clickIntervalsMs: state.clickIntervalsMs,
    targetSequence: state.targets.map((target) => target.value),
    errorTargetIndexes: state.errorTargetIndexes,
    interruptionCount: state.interruptionCount,
    analysis,
  });

  return Object.freeze({
    ...record,
    gridOrder: Object.freeze([...record.gridOrder]),
    clickIntervalsMs: Object.freeze([...record.clickIntervalsMs]),
    targetSequence: Object.freeze([...record.targetSequence]),
    errorTargetIndexes: Object.freeze([...record.errorTargetIndexes]),
    analysis: Object.freeze({
      ...record.analysis,
      clickIntervalsMs: Object.freeze([...record.analysis.clickIntervalsMs]),
      errorPositions: Object.freeze(
        record.analysis.errorPositions.map((position) => Object.freeze({ ...position })),
      ),
    }),
  });
}

export function firstEnabledSchulteSize(enabledSizes: readonly SchulteGridSize[]): SchulteGridSize {
  const first = enabledSizes[0];
  if (first === undefined) throw new Error("At least one Schulte grid size must be enabled");
  return first;
}
