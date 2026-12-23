// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import {
  createSchulteArithmeticProblem,
  createSchulteArithmeticRound,
  SCHULTE_ARITHMETIC_KINDS,
  type ArithmeticExpression,
} from "./arithmetic";
import { SCHULTE_GRID_SIZES } from "./constants";

function calculate(value: ArithmeticExpression): number {
  if (typeof value === "number") return value;
  if (value.op === "square") return value.base ** 2;
  const left = calculate(value.left),
    right = calculate(value.right);
  switch (value.op) {
    case "+":
      return left + right;
    case "−":
      return left - right;
    case "×":
      return left * right;
    case "÷":
      expect(right).not.toBe(0);
      return left / right;
  }
}
describe("Schulte arithmetic generation", () => {
  it.each(SCHULTE_ARITHMETIC_KINDS)(
    "constructs correct expressions for every supported answer: %s",
    (kind) => {
      for (const random of [0, 0.25, 0.5, 0.75, 0.999999]) {
        for (let answer = 1; answer <= 225; answer++) {
          const problem = createSchulteArithmeticProblem(answer, kind, () => random);
          expect(calculate(problem.expression)).toBeCloseTo(answer, 10);
          expect(problem.label.length).toBeLessThanOrEqual(20);
        }
      }
    },
  );
  it.each(SCHULTE_ARITHMETIC_KINDS)("keeps answers unique and targets numeric: %s", (kind) => {
    for (const size of SCHULTE_GRID_SIZES) {
      const round = createSchulteArithmeticRound(size, kind, () => 0.5);
      const expected = Array.from({ length: size * size }, (_, index) => index + 1);
      expect(round.cells.map((cell) => cell.value).sort((a, b) => a - b)).toEqual(expected);
      expect(new Set(round.cells.map((cell) => cell.label)).size).toBe(size * size);
      expect(round.targets.map((target) => target.label)).toEqual(expected.map(String));
      expect(round.cells.every((cell) => cell.accessibleLabel === `算式 ${cell.label}`)).toBe(true);
    }
  });
  it("rejects invalid inputs without retry loops", () => {
    for (const value of [0, -1, 226, 1.5, NaN, Infinity])
      expect(() => createSchulteArithmeticProblem(value, "mixed")).toThrow();
    for (const value of [-1, 1, NaN, Infinity])
      expect(() => createSchulteArithmeticProblem(9, "mixed", () => value)).toThrow();
  });
});
