// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import {
  ARITHMETIC_CORRECT_STREAK_TO_LEVEL_UP,
  ARITHMETIC_MAX_DIFFICULTY,
  ARITHMETIC_MIN_DIFFICULTY,
  ARITHMETIC_WRONG_STREAK_TO_LEVEL_DOWN,
} from "./constants";
import { arithmeticDifficultySchema } from "./schemas";
import type { ArithmeticDifficulty, ArithmeticDifficultyState } from "./types";

export function createArithmeticDifficultyState(
  input: unknown,
): ArithmeticDifficultyState {
  return {
    level: arithmeticDifficultySchema.parse(input),
    correctStreak: 0,
    wrongStreak: 0,
  };
}

export function updateArithmeticDifficulty(
  state: ArithmeticDifficultyState,
  correct: boolean,
): ArithmeticDifficultyState {
  if (correct) {
    const correctStreak = state.correctStreak + 1;
    if (correctStreak >= ARITHMETIC_CORRECT_STREAK_TO_LEVEL_UP) {
      return {
        level: Math.min(
          ARITHMETIC_MAX_DIFFICULTY,
          state.level + 1,
        ) as ArithmeticDifficulty,
        correctStreak: 0,
        wrongStreak: 0,
      };
    }
    return { level: state.level, correctStreak, wrongStreak: 0 };
  }

  const wrongStreak = state.wrongStreak + 1;
  if (wrongStreak >= ARITHMETIC_WRONG_STREAK_TO_LEVEL_DOWN) {
    return {
      level: Math.max(
        ARITHMETIC_MIN_DIFFICULTY,
        state.level - 1,
      ) as ArithmeticDifficulty,
      correctStreak: 0,
      wrongStreak: 0,
    };
  }
  return { level: state.level, correctStreak: 0, wrongStreak };
}
