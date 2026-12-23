// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { SCHULTE_TRAINING_MODES } from "../constants";

import {
  SCHULTE_TRAINING_MODE_STRATEGIES,
  getSchulteTrainingModeStrategy,
  numberToAlphabetLabel,
} from ".";

describe("Schulte training mode strategies", () => {
  it("registers exactly one strategy for every configured mode", () => {
    expect(SCHULTE_TRAINING_MODE_STRATEGIES.map((strategy) => strategy.id)).toEqual(
      SCHULTE_TRAINING_MODES,
    );
  });

  it.each(SCHULTE_TRAINING_MODES)("creates complete unique content and targets for %s", (mode) => {
    const strategy = getSchulteTrainingModeStrategy(mode);
    const round = strategy.createRound(3, () => 0.25);
    const cellValues = round.cells.map((cell) => cell.value);
    const targetValues = round.targets.map((target) => target.value);

    expect(cellValues).toHaveLength(9);
    expect(new Set(cellValues).size).toBe(9);
    expect(new Set(targetValues).size).toBe(9);
    expect([...cellValues].sort((left, right) => left - right)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9,
    ]);
    expect([...targetValues].sort((left, right) => left - right)).toEqual([
      1, 2, 3, 4, 5, 6, 7, 8, 9,
    ]);
    expect(strategy.isCorrect(targetValues[0]!, round.targets[0]!)).toBe(true);
  });

  it("defines distinct target rules for reverse, random, and odd-even modes", () => {
    expect(
      getSchulteTrainingModeStrategy("reverse-sequence")
        .createRound(3, () => 0)
        .targets.map((target) => target.value),
    ).toEqual([9, 8, 7, 6, 5, 4, 3, 2, 1]);
    expect(
      getSchulteTrainingModeStrategy("random-target")
        .createRound(3, () => 0)
        .targets.map((target) => target.value),
    ).not.toEqual([1, 2, 3, 4, 5, 6, 7, 8, 9]);
    expect(
      getSchulteTrainingModeStrategy("odd-even-alternating")
        .createRound(3, () => 0)
        .targets.map((target) => target.value),
    ).toEqual([1, 8, 3, 6, 5, 4, 7, 2, 9]);
  });

  it("provides symbols and text labels in color mode instead of color alone", () => {
    const round = getSchulteTrainingModeStrategy("color-rule").createRound(3, () => 0);
    expect(round.targets[0]).toMatchObject({
      label: "●1",
      accessibleLabel: "蓝色圆点 1",
      tone: "blue",
    });
    expect(round.targets[1]).toMatchObject({
      label: "▲2",
      accessibleLabel: "珊瑚色三角 2",
      tone: "coral",
    });
  });

  it("supports alphabet labels beyond Z and number-letter alternation", () => {
    expect(numberToAlphabetLabel(1)).toBe("A");
    expect(numberToAlphabetLabel(27)).toBe("AA");
    expect(numberToAlphabetLabel(225)).toBe("HQ");
    const mixed = getSchulteTrainingModeStrategy("number-letter-alternating").createRound(
      3,
      () => 0,
    );
    expect(mixed.targets.slice(0, 6).map((target) => target.label)).toEqual([
      "1",
      "A",
      "2",
      "B",
      "3",
      "C",
    ]);
  });

  it("marks only the no-distraction strategy for reduced presentation", () => {
    expect(getSchulteTrainingModeStrategy("distraction-free").distractionFree).toBe(true);
    expect(getSchulteTrainingModeStrategy("standard-sequence").distractionFree).toBe(false);
  });
});
