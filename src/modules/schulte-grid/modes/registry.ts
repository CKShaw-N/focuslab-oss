// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { SCHULTE_TRAINING_MODES } from "../constants";
import { schulteTrainingModeSchema } from "../schemas";
import type { SchulteTrainingMode, TrainingModeStrategy } from "../types";

import { alphabetTrainingModeStrategy } from "./alphabet";
import { colorRuleTrainingModeStrategy } from "./color-rule";
import { distractionFreeTrainingModeStrategy } from "./distraction-free";
import { numberLetterTrainingModeStrategy } from "./number-letter";
import { oddEvenTrainingModeStrategy } from "./odd-even";
import { randomTargetTrainingModeStrategy } from "./random-target";
import { reverseTrainingModeStrategy } from "./reverse";
import { standardTrainingModeStrategy } from "./standard";
import { arithmeticTrainingModeStrategies } from "./arithmetic";

const strategies = [
  standardTrainingModeStrategy,
  reverseTrainingModeStrategy,
  randomTargetTrainingModeStrategy,
  oddEvenTrainingModeStrategy,
  colorRuleTrainingModeStrategy,
  alphabetTrainingModeStrategy,
  numberLetterTrainingModeStrategy,
  distractionFreeTrainingModeStrategy,
  ...arithmeticTrainingModeStrategies,
] as const satisfies readonly TrainingModeStrategy[];

const strategyById = new Map<SchulteTrainingMode, TrainingModeStrategy>(
  strategies.map((strategy) => [strategy.id, strategy]),
);

if (SCHULTE_TRAINING_MODES.some((mode) => !strategyById.has(mode))) {
  throw new Error("Every Schulte training mode must have a registered strategy");
}

export const SCHULTE_TRAINING_MODE_STRATEGIES = Object.freeze([...strategies]);

export function getSchulteTrainingModeStrategy(input: unknown): TrainingModeStrategy {
  const mode = schulteTrainingModeSchema.parse(input);
  const strategy = strategyById.get(mode);
  if (!strategy) throw new Error(`No Schulte training strategy registered for ${mode}`);
  return strategy;
}

export function firstEnabledSchulteMode(
  enabledModes: readonly SchulteTrainingMode[],
): SchulteTrainingMode {
  const first = enabledModes[0];
  if (!first) throw new Error("At least one Schulte training mode must be enabled");
  return first;
}
