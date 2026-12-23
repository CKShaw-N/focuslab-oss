// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { NUMBER_CODE_CHOICE_COUNT } from "./constants";
import { numberSequenceAnswerSchema, numberSequenceLengthSchema } from "./schemas";
import type { NumberChoiceQuestion, NumberCode, NumberSequenceChallenge } from "./types";

export type NumberMemoryRandom = () => number;

function randomIndex(length: number, random: NumberMemoryRandom): number {
  const value = random();
  const normalized = Number.isFinite(value) ? Math.min(Math.max(value, 0), 0.999999999) : 0;
  return Math.floor(normalized * length);
}

export function createChoiceQuestion(
  codes: readonly NumberCode[],
  mode: NumberChoiceQuestion["mode"],
  random: NumberMemoryRandom = Math.random,
): NumberChoiceQuestion {
  if (codes.length < NUMBER_CODE_CHOICE_COUNT) {
    throw new Error("选择训练至少需要 4 条数字编码");
  }
  const targetIndex = randomIndex(codes.length, random);
  const target = codes[targetIndex];
  if (!target) throw new Error("无法生成选择训练题目");
  const remaining = codes.filter((_, index) => index !== targetIndex);
  const start = randomIndex(remaining.length, random);
  const distractors = Array.from(
    { length: NUMBER_CODE_CHOICE_COUNT - 1 },
    (_, index) => remaining[(start + index) % remaining.length],
  ).filter((code): code is NumberCode => code !== undefined);
  const insertionIndex = randomIndex(NUMBER_CODE_CHOICE_COUNT, random);
  const options = [...distractors];
  options.splice(insertionIndex, 0, target);
  return Object.freeze({ mode, target, options: Object.freeze(options) });
}

export function createSequenceChallenge(
  lengthInput: unknown,
  direction: NumberSequenceChallenge["direction"],
  random: NumberMemoryRandom = Math.random,
): NumberSequenceChallenge {
  const length = numberSequenceLengthSchema.parse(lengthInput);
  const values = Object.freeze(Array.from({ length }, () => randomIndex(100, random)));
  return Object.freeze({
    direction,
    values,
    expected: direction === "forward" ? values : Object.freeze([...values].reverse()),
  });
}

export function evaluateSequenceAnswer(
  input: unknown,
  challenge: NumberSequenceChallenge,
): boolean {
  const parsed = numberSequenceAnswerSchema.parse(input);
  return (
    parsed.length === challenge.expected.length &&
    parsed.every((value, index) => value === challenge.expected[index])
  );
}

export function formatNumberCode(number: number): string {
  return String(number).padStart(2, "0");
}
