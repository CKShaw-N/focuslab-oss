// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { SYSTEM_NUMBER_CODES } from "./defaults";
import { createChoiceQuestion, createSequenceChallenge, evaluateSequenceAnswer } from "./training";

describe("number memory training", () => {
  it.each(["number-to-image", "image-to-number"] as const)(
    "creates four unique options for %s",
    (mode) => {
      const question = createChoiceQuestion(SYSTEM_NUMBER_CODES, mode, () => 0);
      expect(question.options).toHaveLength(4);
      expect(new Set(question.options.map((code) => code.number)).size).toBe(4);
      expect(question.options).toContain(question.target);
    },
  );

  it("evaluates forward continuous-number recall", () => {
    const values = [0.01, 0.22, 0.99];
    const challenge = createSequenceChallenge(3, "forward", () => values.shift() ?? 0);
    expect(challenge.values).toEqual([1, 22, 99]);
    expect(evaluateSequenceAnswer("01 22 99", challenge)).toBe(true);
    expect(evaluateSequenceAnswer("99 22 01", challenge)).toBe(false);
  });

  it("evaluates reverse continuous-number recall", () => {
    const values = [0.01, 0.22, 0.99];
    const challenge = createSequenceChallenge(3, "reverse", () => values.shift() ?? 0);
    expect(challenge.expected).toEqual([99, 22, 1]);
    expect(evaluateSequenceAnswer("99,22,01", challenge)).toBe(true);
  });
});
