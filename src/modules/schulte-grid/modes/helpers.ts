// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type {
  RandomSource,
  SchulteGridSize,
  SchulteModeResult,
  SchulteTrainingAnalysis,
  SchulteTrainingCell,
  SchulteTrainingMode,
  SchulteTrainingRound,
  SchulteTrainingTarget,
  TrainingModeStrategy,
} from "../types";

export type CellContentFactory = (value: number) => SchulteTrainingCell;

export interface SequenceModeDefinition {
  readonly id: SchulteTrainingMode;
  readonly name: string;
  readonly description: string;
  readonly instructions: string;
  readonly resultHeadline: string;
  readonly distractionFree?: boolean;
  readonly contentFor?: CellContentFactory;
  createTargetSequence(values: readonly number[], random: RandomSource): readonly number[];
}

export function validateRandomValue(random: RandomSource): number {
  const value = random();
  if (!Number.isFinite(value) || value < 0 || value >= 1) {
    throw new Error("Random source must return a finite number from 0 up to 1");
  }
  return value;
}

export function shuffleValues<T>(values: readonly T[], random: RandomSource): readonly T[] {
  const shuffled = [...values];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const targetIndex = Math.floor(validateRandomValue(random) * (index + 1));
    [shuffled[index], shuffled[targetIndex]] = [shuffled[targetIndex]!, shuffled[index]!];
  }
  return Object.freeze(shuffled);
}

export function createNumericContent(value: number): SchulteTrainingCell {
  return Object.freeze({
    value,
    label: String(value),
    accessibleLabel: `数字 ${value}`,
  });
}

function trendText(analysis: SchulteTrainingAnalysis): string {
  if (analysis.fatigueTrend === "faster") return "后半段节奏比前半段更快";
  if (analysis.fatigueTrend === "slower") return "后半段节奏比前半段更慢";
  return "前后半段节奏基本稳定";
}

function createModeResult(headline: string, analysis: SchulteTrainingAnalysis): SchulteModeResult {
  return Object.freeze({
    headline,
    summary: `${trendText(analysis)}，本次有 ${analysis.errorPositions.length} 个易错目标位置、${analysis.interruptionCount} 次中断。`,
  });
}

export function defineSequenceModeStrategy(
  definition: SequenceModeDefinition,
): TrainingModeStrategy {
  const contentFor = definition.contentFor ?? createNumericContent;
  return Object.freeze({
    id: definition.id,
    name: definition.name,
    description: definition.description,
    instructions: definition.instructions,
    distractionFree: definition.distractionFree ?? false,
    createRound(size: SchulteGridSize, random: RandomSource): SchulteTrainingRound {
      const values = Array.from({ length: size * size }, (_, index) => index + 1);
      const targetSequence = definition.createTargetSequence(values, random);
      const cells = shuffleValues(values, random).map(contentFor);
      const targets = targetSequence.map(contentFor);
      return Object.freeze({
        cells: Object.freeze(cells),
        targets: Object.freeze(targets),
      });
    },
    isCorrect(selectedValue: number, target: SchulteTrainingTarget) {
      return selectedValue === target.value;
    },
    createResult(analysis: SchulteTrainingAnalysis) {
      return createModeResult(definition.resultHeadline, analysis);
    },
  });
}

export function ascendingSequence(values: readonly number[]): readonly number[] {
  return Object.freeze([...values]);
}
