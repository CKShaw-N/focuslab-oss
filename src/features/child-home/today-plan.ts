// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import {
  otherTrainingGroup,
  trainingGroupOf,
  type TrainingGroupId,
} from "@/features/training-coach/groups";

/** One thing to do today on the child home. */
export interface TodayPlanItem {
  readonly moduleId: string;
  readonly title: string;
  readonly targetMinutes: number;
  readonly usedMinutes: number;
  readonly done: boolean;
  /** Set when a parent assigned it. */
  readonly fromParent: boolean;
  /** A short reason shown instead of the minutes, e.g. "5 张卡片要复习". */
  readonly note?: string;
}

export const FLASHCARDS_MODULE_ID = "flashcards";

export interface TodayPlanInput {
  /** Modules the child may open now, in home order. */
  readonly modules: readonly { readonly id: string; readonly name: string }[];
  /** Parent tasks that are not marked completed. */
  readonly parentTasks: readonly {
    readonly title: string;
    readonly moduleId: string;
    readonly targetMinutes: number;
  }[];
  /** Minutes used today per module. */
  readonly usedMinutes: Readonly<Record<string, number>>;
  /** How many items to suggest when no parent task is set. */
  readonly size?: number;
  readonly defaultMinutes?: number;
  /** Flashcards due for review now; when above zero the cards come first, as in Anki. */
  readonly dueCards?: number;
}

/**
 * Today's short list: parent tasks first; otherwise a few modules taken in turn from the
 * left and right groups, starting with the group used less today, so the suggestion rotates
 * instead of always starting with the same module.
 */
export function buildTodayPlan({
  defaultMinutes = 10,
  dueCards = 0,
  modules,
  parentTasks,
  size = 3,
  usedMinutes,
}: TodayPlanInput): readonly TodayPlanItem[] {
  const available = new Map(modules.map((module) => [module.id, module.name]));
  const item = (
    moduleId: string,
    title: string,
    targetMinutes: number,
    fromParent: boolean,
  ): TodayPlanItem => {
    const used = usedMinutes[moduleId] ?? 0;
    return {
      moduleId,
      title,
      targetMinutes,
      usedMinutes: used,
      done: used >= targetMinutes,
      fromParent,
    };
  };

  const assigned = parentTasks
    .filter((task) => available.has(task.moduleId))
    .slice(0, size)
    .map((task) => item(task.moduleId, task.title, task.targetMinutes, true));
  if (assigned.length > 0) return assigned;

  const groupMinutes = (group: TrainingGroupId) =>
    modules
      .filter((module) => trainingGroupOf(module.id) === group)
      .reduce((sum, module) => sum + (usedMinutes[module.id] ?? 0), 0);
  const first: TrainingGroupId = groupMinutes("left") <= groupMinutes("right") ? "left" : "right";
  // Least-used modules first inside each group.
  const queue = (group: TrainingGroupId) =>
    modules
      .filter((module) => trainingGroupOf(module.id) === group)
      .toSorted((a, b) => (usedMinutes[a.id] ?? 0) - (usedMinutes[b.id] ?? 0));
  const queues = { left: queue("left"), right: queue("right") };
  const ungrouped = modules.filter((module) => trainingGroupOf(module.id) === null);

  const picked: { id: string; name: string }[] = [];
  let group = first;
  while (picked.length < size && (queues.left.length > 0 || queues.right.length > 0)) {
    const next = queues[group].shift() ?? queues[otherTrainingGroup(group)].shift();
    if (next) picked.push(next);
    group = otherTrainingGroup(group);
  }
  for (const entry of ungrouped) if (picked.length < size) picked.push(entry);

  // Cards that are due today matter most: put the flashcards first when any are waiting.
  if (dueCards > 0 && available.has(FLASHCARDS_MODULE_ID)) {
    const index = picked.findIndex((module) => module.id === FLASHCARDS_MODULE_ID);
    const flashcards = { id: FLASHCARDS_MODULE_ID, name: available.get(FLASHCARDS_MODULE_ID)! };
    if (index >= 0) picked.splice(index, 1);
    else if (picked.length >= size) picked.pop();
    picked.unshift(flashcards);
  }

  return picked.map((module) => {
    const entry = item(module.id, module.name, defaultMinutes, false);
    return module.id === FLASHCARDS_MODULE_ID && dueCards > 0 && !entry.done
      ? { ...entry, note: `${dueCards} 张卡片要复习` }
      : entry;
  });
}

/** The module to recommend now: the first item not done yet, or null when all are done. */
export function nextTodayItem(plan: readonly TodayPlanItem[]): TodayPlanItem | null {
  return plan.find((entry) => !entry.done) ?? null;
}
