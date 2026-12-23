// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { SCHULTE_GRID_SIZES } from "./constants";
import { createNumericContent, shuffleValues, validateRandomValue } from "./modes/helpers";
import type { RandomSource, SchulteGridSize, SchulteTrainingRound } from "./types";

export const SCHULTE_ARITHMETIC_KINDS = [
  "add-subtract",
  "multiply-divide",
  "mixed",
  "squares",
  "fractions",
] as const;
export type SchulteArithmeticKind = (typeof SCHULTE_ARITHMETIC_KINDS)[number];
export const SCHULTE_ARITHMETIC_LABELS: Record<SchulteArithmeticKind, string> = {
  "add-subtract": "加减运算",
  "multiply-divide": "乘除运算",
  mixed: "四则混合",
  squares: "平方组合",
  fractions: "分数运算",
};
export type ArithmeticExpression =
  | number
  | { op: "+" | "−" | "×" | "÷"; left: ArithmeticExpression; right: ArithmeticExpression }
  | { op: "square"; base: number };
export interface SchulteArithmeticProblem {
  answer: number;
  expression: ArithmeticExpression;
  label: string;
}
function format(expression: ArithmeticExpression, nested = false): string {
  if (typeof expression === "number") return String(expression);
  if (expression.op === "square") return `${expression.base}²`;
  const text = `${format(expression.left, true)}${expression.op}${format(expression.right, true)}`;
  return nested ? `(${text})` : text;
}
function binary(
  op: "+" | "−" | "×" | "÷",
  left: ArithmeticExpression,
  right: ArithmeticExpression,
): ArithmeticExpression {
  return { op, left, right };
}

// Construct from the answer: no eval, retries, zero denominators, or rounded fractions.
export function createSchulteArithmeticProblem(
  answer: number,
  kind: SchulteArithmeticKind,
  random: RandomSource = Math.random,
): SchulteArithmeticProblem {
  if (!Number.isInteger(answer) || answer < 1 || answer > 225)
    throw new Error("答案必须为 1–225 的整数");
  if (!SCHULTE_ARITHMETIC_KINDS.includes(kind)) throw new Error("未知算术类型");
  const pick = (count: number) => Math.floor(validateRandomValue(random) * count);
  const family = kind === "mixed" ? (["add-subtract", "multiply-divide"] as const)[pick(2)]! : kind;
  let expression: ArithmeticExpression;
  let label: string;
  if (family === "add-subtract") {
    if (answer > 1 && pick(2) === 0) {
      const left = 1 + pick(answer - 1);
      expression = binary("+", left, answer - left);
    } else {
      const right = 1 + pick(9);
      expression = binary("−", answer + right, right);
    }
  } else if (family === "multiply-divide") {
    const factors = Array.from({ length: answer }, (_, index) => index + 1).filter(
      (value) => answer % value === 0,
    );
    if (pick(2) === 0) {
      const left = factors[pick(factors.length)]!;
      expression = binary("×", left, answer / left);
    } else {
      const right = 2 + pick(8);
      expression = binary("÷", answer * right, right);
    }
  } else if (family === "squares") {
    const base = Math.ceil(Math.sqrt(answer)) + pick(2);
    const square: ArithmeticExpression = { op: "square", base };
    expression = base * base === answer ? square : binary("−", square, base * base - answer);
  } else {
    const denominator = 2 + pick(8);
    const numerator = 1 + pick(answer * denominator - 1);
    expression = binary(
      "+",
      binary("÷", numerator, denominator),
      binary("÷", answer * denominator - numerator, denominator),
    );
    // Slash denotes fractions; both fractions are proper when the target is 1.
    label = `${numerator}/${denominator}+${answer * denominator - numerator}/${denominator}`;
    return { answer, expression, label };
  }
  return { answer, expression, label: format(expression) };
}

export function createSchulteArithmeticRound(
  size: SchulteGridSize,
  kind: SchulteArithmeticKind,
  random: RandomSource = Math.random,
): SchulteTrainingRound {
  if (!SCHULTE_GRID_SIZES.includes(size)) throw new Error("不支持的方格尺寸");
  const values = Array.from({ length: size * size }, (_, index) => index + 1);
  const problems = values.map((value) => createSchulteArithmeticProblem(value, kind, random));
  return {
    cells: shuffleValues(problems, random).map((problem) => ({
      value: problem.answer,
      label: problem.label,
      accessibleLabel: `算式 ${problem.label}`,
    })),
    targets: values.map(createNumericContent),
  };
}
