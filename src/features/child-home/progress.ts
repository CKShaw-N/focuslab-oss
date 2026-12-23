// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

/**
 * "我的进步": a few numbers a child can read at a glance, taken from records already kept
 * on this device (idea from Elevate and Peak, which show each skill improving over time).
 */

export interface ProgressLine {
  readonly moduleId: string;
  readonly title: string;
  /** e.g. "最快 18.2 秒" or "最好 100%". */
  readonly best: string;
  /** e.g. "最近 21.0 秒". */
  readonly latest: string;
  /** One short encouraging line comparing the latest round with the one before. */
  readonly change: string | null;
  /** Up to 8 recent values, oldest first, scaled 0–1 where higher is better. */
  readonly trend: readonly number[];
}

interface SchulteLike {
  readonly mode: string;
  readonly gridSize: number;
  readonly completedAt: string;
  readonly durationMs: number;
}

interface ArithmeticLike {
  readonly completedAt: string;
  readonly attempts: readonly { readonly correct: boolean }[];
}

const TREND_LENGTH = 8;
const seconds = (ms: number) => `${(ms / 1000).toFixed(1)} 秒`;

function scale(values: readonly number[], higherIsBetter: boolean): number[] {
  if (values.length === 0) return [];
  const min = Math.min(...values);
  const max = Math.max(...values);
  if (max === min) return values.map(() => 0.5);
  return values.map((value) => {
    const share = (value - min) / (max - min);
    return higherIsBetter ? share : 1 - share;
  });
}

/** Standard-order rounds of the grid size played most recently. */
export function schulteProgress(records: readonly SchulteLike[]): ProgressLine | null {
  const standard = records
    .filter((record) => record.mode === "standard")
    .toSorted((a, b) => a.completedAt.localeCompare(b.completedAt));
  const latest = standard.at(-1);
  if (!latest) return null;
  const sameSize = standard.filter((record) => record.gridSize === latest.gridSize);
  const best = Math.min(...sameSize.map((record) => record.durationMs));
  const previous = sameSize.at(-2);
  let change: string | null = null;
  if (previous) {
    const diff = previous.durationMs - latest.durationMs;
    change =
      diff >= 100
        ? `比上次快了 ${(diff / 1000).toFixed(1)} 秒`
        : diff <= -100
          ? "比上次慢一点，没关系"
          : "和上次差不多";
  }
  return {
    moduleId: "schulte-grid",
    title: `舒尔特方格 ${latest.gridSize}×${latest.gridSize}`,
    best: `最快 ${seconds(best)}`,
    latest: `最近 ${seconds(latest.durationMs)}`,
    change,
    trend: scale(
      sameSize.slice(-TREND_LENGTH).map((record) => record.durationMs),
      false,
    ),
  };
}

export function arithmeticProgress(records: readonly ArithmeticLike[]): ProgressLine | null {
  const rounds = records
    .filter((record) => record.attempts.length > 0)
    .toSorted((a, b) => a.completedAt.localeCompare(b.completedAt))
    .map((record) =>
      Math.round(
        (record.attempts.filter((attempt) => attempt.correct).length / record.attempts.length) *
          100,
      ),
    );
  const latest = rounds.at(-1);
  if (latest === undefined) return null;
  const previous = rounds.at(-2);
  const change =
    previous === undefined
      ? null
      : latest > previous
        ? `正确率比上次高了 ${latest - previous}%`
        : latest === previous
          ? "和上次一样稳"
          : "比上次低一点，没关系";
  return {
    moduleId: "arithmetic",
    title: "心算训练",
    best: `最好 ${Math.max(...rounds)}%`,
    latest: `最近 ${latest}%`,
    change,
    trend: rounds.slice(-TREND_LENGTH).map((value) => value / 100),
  };
}
