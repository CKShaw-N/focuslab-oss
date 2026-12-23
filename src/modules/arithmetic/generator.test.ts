// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { DEFAULT_ARITHMETIC_SETTINGS } from "./constants";
import {
  calculateArithmeticAnswer,
  generateArithmeticQuestion,
  isArithmeticAnswerCorrect,
} from "./generator";

const fixedId = () => "question-1";

describe("arithmetic generator", () => {
  it.each(["add", "subtract", "multiply", "divide"] as const)(
    "generates a valid %s question",
    (operation) => {
      const question = generateArithmeticQuestion({
        settings: { ...DEFAULT_ARITHMETIC_SETTINGS, operation },
        difficulty: 3,
        random: () => 0.5,
        createId: fixedId,
      });
      expect(question.operation).toBe(operation);
      expect(question.right).not.toBe(0);
    },
  );

  it("avoids 0 ÷ n questions and respects the minimum operand when dividing", () => {
    for (const randomValue of [0, 0.01, 0.5, 0.999_999]) {
      for (const allowRemainders of [false, true]) {
        const question = generateArithmeticQuestion({
          settings: {
            ...DEFAULT_ARITHMETIC_SETTINGS,
            operation: "divide",
            minOperand: 3,
            maxOperand: 50,
            allowRemainders,
          },
          difficulty: 5,
          random: () => randomValue,
          createId: fixedId,
        });
        expect(question.right).toBeGreaterThanOrEqual(3);
        expect(question.left).toBeGreaterThanOrEqual(question.right);
        expect(question.answer.value).toBeGreaterThanOrEqual(1);
      }
    }
  });

  it("never generates a zero divisor or illegal exact division", () => {
    for (const randomValue of [0, 0.01, 0.5, 0.999_999]) {
      const question = generateArithmeticQuestion({
        settings: {
          ...DEFAULT_ARITHMETIC_SETTINGS,
          operation: "divide",
          maxOperand: 100,
          allowRemainders: false,
        },
        difficulty: 5,
        random: () => randomValue,
        createId: fixedId,
      });
      expect(question.right).toBeGreaterThan(0);
      expect(question.left % question.right).toBe(0);
      expect(question.answer.remainder).toBeNull();
    }
  });

  it("keeps subtraction non-negative unless negative results are enabled", () => {
    const safe = generateArithmeticQuestion({
      settings: {
        ...DEFAULT_ARITHMETIC_SETTINGS,
        operation: "subtract",
        allowNegativeResults: false,
      },
      difficulty: 5,
      random: (() => {
        const values = [0, 0.99];
        return () => values.shift() ?? 0;
      })(),
      createId: fixedId,
    });
    expect(safe.answer.value).toBeGreaterThanOrEqual(0);

    const negative = generateArithmeticQuestion({
      settings: {
        ...DEFAULT_ARITHMETIC_SETTINGS,
        operation: "subtract",
        allowNegativeResults: true,
      },
      difficulty: 5,
      random: (() => {
        const values = [0, 0.99];
        return () => values.shift() ?? 0;
      })(),
      createId: fixedId,
    });
    expect(negative.answer.value).toBeLessThan(0);
  });

  it("returns quotient and remainder when remainder training is enabled", () => {
    expect(calculateArithmeticAnswer("divide", 17, 5)).toEqual({ value: 3, remainder: 2 });
    expect(isArithmeticAnswerCorrect({ value: 3, remainder: 2 }, { value: 3, remainder: 2 })).toBe(
      true,
    );
    expect(isArithmeticAnswerCorrect({ value: 3, remainder: 2 }, { value: 3, remainder: 1 })).toBe(
      false,
    );
  });

  it("rejects division by zero", () => {
    expect(() => calculateArithmeticAnswer("divide", 10, 0)).toThrow("除数不能为 0");
  });

  it("uses all operations in mixed mode", () => {
    const operations = [0, 0.26, 0.51, 0.76].map(
      (randomValue) =>
        generateArithmeticQuestion({
          settings: DEFAULT_ARITHMETIC_SETTINGS,
          difficulty: 2,
          random: () => randomValue,
          createId: fixedId,
        }).operation,
    );
    expect(operations).toEqual(["add", "subtract", "multiply", "divide"]);
  });
});
