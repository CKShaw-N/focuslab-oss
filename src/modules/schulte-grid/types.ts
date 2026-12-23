// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { SCHULTE_GRID_SIZES, SCHULTE_TRAINING_MODES } from "./constants";

export type SchulteGridSize = (typeof SCHULTE_GRID_SIZES)[number];
export type SchulteTrainingMode = (typeof SCHULTE_TRAINING_MODES)[number];
export type SchulteSessionStatus = "ready" | "running" | "paused" | "completed";
export type SchulteFeedback = "idle" | "correct" | "incorrect";
export type SchulteCellTone = "blue" | "coral" | "gold" | "teal";
export type SchulteFatigueTrend = "faster" | "stable" | "slower";
export type RandomSource = () => number;

export interface SchulteSettings {
  readonly enabledSizes: readonly SchulteGridSize[];
  readonly enabledModes: readonly SchulteTrainingMode[];
}

export interface SchulteTrainingCell {
  readonly value: number;
  readonly label: string;
  readonly accessibleLabel: string;
  readonly tone?: SchulteCellTone;
}

export type SchulteTrainingTarget = SchulteTrainingCell;

export interface SchulteTrainingRound {
  readonly cells: readonly SchulteTrainingCell[];
  readonly targets: readonly SchulteTrainingTarget[];
}

export interface SchulteErrorPosition {
  readonly targetIndex: number;
  readonly targetLabel: string;
  readonly errors: number;
}

export interface SchulteTrainingAnalysis {
  readonly clickIntervalsMs: readonly number[];
  readonly firstHalfAverageMs: number;
  readonly secondHalfAverageMs: number;
  readonly fatigueChangePercent: number;
  readonly fatigueTrend: SchulteFatigueTrend;
  readonly errorPositions: readonly SchulteErrorPosition[];
  readonly interruptionCount: number;
}

export interface SchulteModeResult {
  readonly headline: string;
  readonly summary: string;
}

export interface TrainingModeStrategy {
  readonly id: SchulteTrainingMode;
  readonly name: string;
  readonly description: string;
  readonly instructions: string;
  readonly distractionFree: boolean;
  createRound(size: SchulteGridSize, random: RandomSource): SchulteTrainingRound;
  isCorrect(selectedValue: number, target: SchulteTrainingTarget): boolean;
  createResult(analysis: SchulteTrainingAnalysis): SchulteModeResult;
}

export interface SchulteTrainingRecord {
  readonly id: string;
  readonly moduleId: "schulte-grid";
  readonly mode: SchulteTrainingMode;
  readonly gridSize: SchulteGridSize;
  readonly gridOrder: readonly number[];
  readonly startedAt: string;
  readonly completedAt: string;
  readonly durationMs: number;
  readonly errors: number;
  readonly correctClicks: number;
  readonly accuracy: number;
  readonly averageClickMs: number;
  readonly slowestClickMs: number;
  readonly clickIntervalsMs: readonly number[];
  readonly targetSequence: readonly number[];
  readonly errorTargetIndexes: readonly number[];
  readonly interruptionCount: number;
  readonly analysis: SchulteTrainingAnalysis;
}

export interface SchulteRepositorySnapshot {
  readonly settings: SchulteSettings;
  readonly records: readonly SchulteTrainingRecord[];
  readonly recoveredFromInvalidStorage: boolean;
}

export interface SchulteRepository {
  readRawBackup?(): Promise<string>;
  restoreBackup?(fileText: string, expectedRaw: string): Promise<string>;
  load(): Promise<SchulteRepositorySnapshot>;
  saveSettings(input: unknown): Promise<SchulteRepositorySnapshot>;
  saveRecord(input: unknown): Promise<SchulteRepositorySnapshot>;
}

export interface SchulteGridLayoutInput {
  readonly viewportWidth: number;
  readonly viewportHeight: number;
  readonly availableWidth: number;
  readonly size: SchulteGridSize;
  readonly fullscreen: boolean;
}

export interface SchulteGridLayout {
  readonly containerSize: number;
  readonly cellSize: number;
  readonly fontSize: number;
  readonly gap: number;
  readonly padding: number;
}

export interface SchulteSessionState {
  readonly status: SchulteSessionStatus;
  readonly size: SchulteGridSize;
  readonly mode: SchulteTrainingMode;
  readonly cells: readonly SchulteTrainingCell[];
  readonly targets: readonly SchulteTrainingTarget[];
  readonly targetIndex: number;
  readonly errors: number;
  readonly errorTargetIndexes: readonly number[];
  readonly interruptionCount: number;
  readonly correctClicks: number;
  readonly clickIntervalsMs: readonly number[];
  readonly sessionStartedAtMs: number | null;
  readonly runStartedAtMs: number | null;
  readonly lastCorrectAtMs: number | null;
  readonly elapsedBeforeRunMs: number;
  readonly feedback: SchulteFeedback;
}

export type SchulteSessionAction =
  | { readonly type: "start"; readonly nowMs: number }
  | {
      readonly type: "pause";
      readonly nowMs: number;
      /** False for a pause the child immediately took back, such as cancelling "退出训练". */
      readonly countsAsInterruption?: boolean;
    }
  | { readonly type: "resume"; readonly nowMs: number }
  | { readonly type: "select"; readonly value: number; readonly nowMs: number }
  | {
      readonly type: "reset";
      readonly size: SchulteGridSize;
      readonly mode: SchulteTrainingMode;
      readonly round: SchulteTrainingRound;
    };
