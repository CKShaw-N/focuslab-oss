// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { ARITHMETIC_QUESTION_OPERATIONS } from "./constants";
import {
  arithmeticAnswerSchema,
  arithmeticDifficultySchema,
  arithmeticQuestionSchema,
  arithmeticSettingsSchema,
} from "./schemas";
import type {
  ArithmeticAnswer,
  ArithmeticQuestion,
  ArithmeticQuestionOperation,
  ArithmeticRandom,
} from "./types";

export interface GenerateArithmeticQuestionOptions {
  readonly settings: unknown;
  readonly difficulty: unknown;
  readonly random?: ArithmeticRandom;
  readonly createId?: () => string;
}

const SYMBOLS: Readonly<Record<ArithmeticQuestionOperation, string>> = {
  add: "+",
  subtract: "−",
  multiply: "×",
  divide: "÷",
};

function normalizeRandom(random: ArithmeticRandom): number {
  const value = random();
  if (!Number.isFinite(value)) return 0;
  return Math.min(0.999_999_999, Math.max(0, value));
}

function randomInteger(min: number, max: number, random: ArithmeticRandom): number {
  if (max <= min) return min;
  return min + Math.floor(normalizeRandom(random) * (max - min + 1));
}

function operationFor(
  configuredOperation: string,
  random: ArithmeticRandom,
): ArithmeticQuestionOperation {
  if (configuredOperation !== "mixed") {
    return configuredOperation as ArithmeticQuestionOperation;
  }
  return (
    ARITHMETIC_QUESTION_OPERATIONS[
      randomInteger(0, ARITHMETIC_QUESTION_OPERATIONS.length - 1, random)
    ] ?? "add"
  );
}

function hintFor(operation: ArithmeticQuestionOperation, right: number): string {
  if (operation === "add") return "可以从较大的数开始，继续向前数。";
  if (operation === "subtract") return "想一想：减去后，还剩下多少？";
  if (operation === "multiply") return `可以把它看成 ${right} 组相同的数。`;
  return "想一想：被除数里能放下多少组除数？";
}

function buildOperands(
  operation: ArithmeticQuestionOperation,
  min: number,
  max: number,
  allowNegativeResults: boolean,
  allowRemainders: boolean,
  random: ArithmeticRandom,
): { readonly left: number; readonly right: number } {
  if (operation === "divide") {
    const upper = Math.max(1, max);
    // Respect the minimum operand for the divisor and avoid trivial 0 ÷ n questions.
    const right = randomInteger(Math.min(Math.max(1, min), upper), upper, random);
    if (allowRemainders) {
      return { left: randomInteger(Math.max(min, right), Math.max(upper, right), random), right };
    }
    const maxQuotient = Math.max(1, Math.floor(upper / right));
    const quotient = randomInteger(1, maxQuotient, random);
    return { left: right * quotient, right };
  }

  let left = randomInteger(min, max, random);
  let right = randomInteger(min, max, random);
  if (operation === "subtract" && !allowNegativeResults && left < right) {
    [left, right] = [right, left];
  }
  return { left, right };
}

export function calculateArithmeticAnswer(
  operationInput: unknown,
  left: number,
  right: number,
): ArithmeticAnswer {
  const operation = arithmeticQuestionSchema.shape.operation.parse(operationInput);
  if (operation === "add") return { value: left + right, remainder: null };
  if (operation === "subtract") return { value: left - right, remainder: null };
  if (operation === "multiply") return { value: left * right, remainder: null };
  if (right === 0) throw new Error("除数不能为 0");
  return { value: Math.trunc(left / right), remainder: Math.abs(left % right) };
}

export function isArithmeticAnswerCorrect(
  expectedInput: unknown,
  submittedInput: unknown,
): boolean {
  const expected = arithmeticAnswerSchema.parse(expectedInput);
  const submitted = arithmeticAnswerSchema.parse(submittedInput);
  return expected.value === submitted.value && expected.remainder === submitted.remainder;
}

export function generateArithmeticQuestion({
  createId = () => globalThis.crypto.randomUUID(),
  difficulty: difficultyInput,
  random = Math.random,
  settings: settingsInput,
}: GenerateArithmeticQuestionOptions): ArithmeticQuestion {
  const settings = arithmeticSettingsSchema.parse(settingsInput);
  const difficulty = arithmeticDifficultySchema.parse(difficultyInput);
  const operation = operationFor(settings.operation, random);
  const progress = difficulty / 5;
  const effectiveMax = Math.max(
    settings.minOperand,
    Math.ceil(settings.minOperand + (settings.maxOperand - settings.minOperand) * progress),
  );
  const { left, right } = buildOperands(
    operation,
    settings.minOperand,
    effectiveMax,
    settings.allowNegativeResults,
    settings.allowRemainders,
    random,
  );
  const rawAnswer = calculateArithmeticAnswer(operation, left, right);
  const answer = {
    ...rawAnswer,
    remainder: operation === "divide" && settings.allowRemainders ? rawAnswer.remainder : null,
  };
  return arithmeticQuestionSchema.parse({
    id: createId(),
    operation,
    left,
    right,
    answer,
    prompt: `${left} ${SYMBOLS[operation]} ${right} = ?`,
    hint: hintFor(operation, right),
    difficulty,
  });
}
