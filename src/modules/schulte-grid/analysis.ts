// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type {
  SchulteErrorPosition,
  SchulteFatigueTrend,
  SchulteSessionState,
  SchulteTrainingAnalysis,
} from "./types";

const STABLE_CHANGE_THRESHOLD_PERCENT = 10;

function calculateAverage(values: readonly number[]): number {
  if (values.length === 0) return 0;
  return Math.round(values.reduce((total, value) => total + value, 0) / values.length);
}

function calculateFatigueChange(firstHalfAverageMs: number, secondHalfAverageMs: number): number {
  if (firstHalfAverageMs === 0) return 0;
  return (
    Math.round(((secondHalfAverageMs - firstHalfAverageMs) / firstHalfAverageMs) * 10_000) / 100
  );
}

function classifyFatigueTrend(changePercent: number): SchulteFatigueTrend {
  if (changePercent < -STABLE_CHANGE_THRESHOLD_PERCENT) return "faster";
  if (changePercent > STABLE_CHANGE_THRESHOLD_PERCENT) return "slower";
  return "stable";
}

function createErrorPositions(state: SchulteSessionState): readonly SchulteErrorPosition[] {
  const errorCountByTarget = new Map<number, number>();
  state.errorTargetIndexes.forEach((targetIndex) => {
    errorCountByTarget.set(targetIndex, (errorCountByTarget.get(targetIndex) ?? 0) + 1);
  });
  return Object.freeze(
    [...errorCountByTarget.entries()]
      .sort(([left], [right]) => left - right)
      .map(([targetIndex, errors]) =>
        Object.freeze({
          targetIndex,
          targetLabel: state.targets[targetIndex]?.accessibleLabel ?? `目标 ${targetIndex + 1}`,
          errors,
        }),
      ),
  );
}

export function analyzeSchulteSession(state: SchulteSessionState): SchulteTrainingAnalysis {
  const middle = Math.ceil(state.clickIntervalsMs.length / 2);
  const firstHalfAverageMs = calculateAverage(state.clickIntervalsMs.slice(0, middle));
  const secondHalfAverageMs = calculateAverage(state.clickIntervalsMs.slice(middle));
  const fatigueChangePercent = calculateFatigueChange(firstHalfAverageMs, secondHalfAverageMs);

  return Object.freeze({
    clickIntervalsMs: Object.freeze([...state.clickIntervalsMs]),
    firstHalfAverageMs,
    secondHalfAverageMs,
    fatigueChangePercent,
    fatigueTrend: classifyFatigueTrend(fatigueChangePercent),
    errorPositions: createErrorPositions(state),
    interruptionCount: state.interruptionCount,
  });
}
