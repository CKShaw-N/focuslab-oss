// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { arithmeticProgress, schulteProgress } from "./progress";

const schulte = (gridSize: number, durationMs: number, day: number, mode = "standard") => ({
  mode,
  gridSize,
  durationMs,
  completedAt: `2026-12-${String(day).padStart(2, "0")}T10:00:00.000Z`,
});

describe("schulteProgress", () => {
  it("follows the latest grid size in standard order", () => {
    const line = schulteProgress([
      schulte(3, 20_000, 1),
      schulte(4, 60_000, 2),
      schulte(3, 18_000, 3),
      schulte(3, 15_500, 4),
      schulte(3, 5_000, 5, "reverse"),
    ]);
    expect(line).toMatchObject({
      title: "舒尔特方格 3×3",
      best: "最快 15.5 秒",
      latest: "最近 15.5 秒",
      change: "比上次快了 2.5 秒",
    });
    expect(line?.trend).toEqual([0, expect.closeTo(0.444, 2), 1]);
  });

  it("is empty without standard rounds", () => {
    expect(schulteProgress([])).toBeNull();
    expect(schulteProgress([schulte(3, 1_000, 1, "reverse")])).toBeNull();
  });
});

describe("arithmeticProgress", () => {
  const round = (correct: number, total: number, day: number) => ({
    completedAt: `2026-12-${String(day).padStart(2, "0")}T10:00:00.000Z`,
    attempts: Array.from({ length: total }, (_, index) => ({ correct: index < correct })),
  });

  it("compares accuracy with the round before", () => {
    expect(arithmeticProgress([round(6, 10, 1), round(9, 10, 2)])).toMatchObject({
      best: "最好 90%",
      latest: "最近 90%",
      change: "正确率比上次高了 30%",
      trend: [0.6, 0.9],
    });
    expect(arithmeticProgress([round(5, 10, 1)])?.change).toBeNull();
    expect(arithmeticProgress([])).toBeNull();
  });
});
