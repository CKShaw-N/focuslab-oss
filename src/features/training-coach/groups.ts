// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

/**
 * The two training groups the child home and the in-training coach use.
 *
 * "左脑 / 右脑" is a familiar way to talk about two kinds of practice, not a claim about how
 * brains work: research does not support sorting people or skills into left- and right-brained.
 * So the coach never states it as science, and the names are kept here in one place.
 */
export type TrainingGroupId = "left" | "right";

/** Display names for the two groups. Change them here to rename the groups everywhere. */
export const TRAINING_GROUP_LABELS: Readonly<Record<TrainingGroupId, string>> = {
  left: "左脑训练",
  right: "右脑训练",
};

/**
 * Which group each module belongs to.
 * - left: words, numbers and rules worked through step by step (calculation, vocabulary, cards).
 * - right: space, pictures and visual scanning (grid search, places in a room, number images).
 */
export const MODULE_TRAINING_GROUPS: Readonly<Record<string, TrainingGroupId>> = {
  arithmetic: "left",
  "language-learning": "left",
  flashcards: "left",
  "schulte-grid": "right",
  "memory-palace": "right",
  "number-memory": "right",
};

export function trainingGroupOf(moduleId: string): TrainingGroupId | null {
  return MODULE_TRAINING_GROUPS[moduleId] ?? null;
}

export function otherTrainingGroup(group: TrainingGroupId): TrainingGroupId {
  return group === "left" ? "right" : "left";
}

export function trainingGroupLabel(moduleId: string): string | null {
  const group = trainingGroupOf(moduleId);
  return group ? TRAINING_GROUP_LABELS[group] : null;
}
