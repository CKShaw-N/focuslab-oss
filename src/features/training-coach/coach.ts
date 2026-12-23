// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

import type { TrainingEvent } from "./events";
import {
  BREAK_TIPS,
  ROUND_END_LINES,
  START_LINES,
  nextFact,
  pickLine,
  type LearningFact,
} from "./facts";
import {
  TRAINING_GROUP_LABELS,
  otherTrainingGroup,
  trainingGroupOf,
  type TrainingGroupId,
} from "./groups";
import type { TrainingCoachSettings } from "./settings";

export const TRAINING_COACH_PROGRESS_KEY = "focuslab.training-coach-progress.v1";
/** A gap this long starts a new sitting, the same break that resets the parent's session clock. */
export const COACH_SITTING_BREAK_MS = 10 * 60_000;
/** Facts at most this often, so they stay a treat and not a lecture. */
export const COACH_FACT_INTERVAL_MS = 5 * 60_000;
/** Warn this many minutes before the parent's per-session limit closes the training. */
export const COACH_LIMIT_WARNING_MINUTES = 3;
/** A short "you've done N" note every this many questions. */
export const COACH_MILESTONE_EVERY = 10;
/** Between questions, a fact may come only on every this many answers. */
export const COACH_FACT_EVERY_ANSWERS = 5;

const progressSchema = z
  .object({
    schemaVersion: z.literal(1),
    day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    lastEventAt: z.number().finite().nonnegative(),
    answered: z.number().int().nonnegative(),
    rounds: z.number().int().nonnegative(),
    greeted: z.boolean(),
    breakAnnounced: z.boolean(),
    nextBreakAtAnswered: z.number().int().nonnegative(),
    nextBreakAtMinutes: z.number().finite().nonnegative(),
    limitWarned: z.boolean(),
    rotationPromptedAt: z.object({ left: z.number(), right: z.number() }).strict(),
    lastFactAt: z.number().finite().nonnegative().nullable(),
    shownFactIds: z.array(z.string().max(80)).max(100),
  })
  .strict();

export type CoachProgress = z.infer<typeof progressSchema>;

export interface CoachModuleLink {
  readonly id: string;
  readonly name: string;
  readonly route: string;
}

export type CoachCard =
  | {
      readonly kind: "break";
      readonly title: string;
      readonly body: string;
      readonly tip: string | null;
    }
  | {
      readonly kind: "rotate";
      readonly title: string;
      readonly body: string;
      readonly targetGroupLabel: string;
      readonly targets: readonly CoachModuleLink[];
    }
  | {
      readonly kind: "fact";
      readonly title: string;
      readonly fact: LearningFact;
    };

export interface CoachContext {
  readonly nowMs: number;
  readonly settings: TrainingCoachSettings;
  /** Minutes in each group in the current sitting, from the training time ledger. */
  readonly groupMinutes: Readonly<Record<TrainingGroupId, number>>;
  /** Minutes in the current module's session and the parent's limit for it, if any. */
  readonly moduleSessionMinutes: number;
  readonly sessionLimitMinutes: number | null;
  /** Modules of the other group the child can open now. */
  readonly otherGroupModules: readonly CoachModuleLink[];
}

export interface CoachDecision {
  readonly progress: CoachProgress;
  readonly toast: string | null;
  readonly card: CoachCard | null;
}

function localDay(nowMs: number): string {
  const date = new Date(nowMs);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function freshCoachProgress(
  nowMs: number,
  settings: TrainingCoachSettings,
  shownFactIds: readonly string[] = [],
): CoachProgress {
  return {
    schemaVersion: 1,
    day: localDay(nowMs),
    lastEventAt: nowMs,
    answered: 0,
    rounds: 0,
    greeted: false,
    breakAnnounced: false,
    nextBreakAtAnswered: settings.breakEveryQuestions,
    nextBreakAtMinutes: settings.breakEveryMinutes,
    limitWarned: false,
    rotationPromptedAt: { left: 0, right: 0 },
    lastFactAt: null,
    shownFactIds: [...shownFactIds],
  };
}

type StoragePort = Pick<Storage, "getItem" | "setItem">;

/** Loads this sitting's progress; a new day or a long enough break starts a new sitting. */
export function loadCoachProgress(
  storage: StoragePort,
  nowMs: number,
  settings: TrainingCoachSettings,
): CoachProgress {
  try {
    const raw = storage.getItem(TRAINING_COACH_PROGRESS_KEY);
    if (raw === null) return freshCoachProgress(nowMs, settings);
    const parsed = progressSchema.parse(JSON.parse(raw));
    if (parsed.day !== localDay(nowMs)) return freshCoachProgress(nowMs, settings);
    if (nowMs - parsed.lastEventAt >= COACH_SITTING_BREAK_MS) {
      // Same day: keep which facts were already shown so they don't repeat.
      return freshCoachProgress(nowMs, settings, parsed.shownFactIds);
    }
    return parsed;
  } catch {
    return freshCoachProgress(nowMs, settings);
  }
}

export function saveCoachProgress(storage: StoragePort, progress: CoachProgress): void {
  try {
    storage.setItem(TRAINING_COACH_PROGRESS_KEY, JSON.stringify(progress));
  } catch {
    // Storage full or blocked: the coach just starts counting again next time.
  }
}

function countLine(progress: CoachProgress): string {
  if (progress.answered > 0) return `这次已经做了 ${progress.answered} 道题`;
  if (progress.rounds > 0) return `这次已经完成 ${progress.rounds} 轮`;
  return "这次练得很认真";
}

function sittingMinutes(context: CoachContext): number {
  return context.groupMinutes.left + context.groupMinutes.right;
}

function breakDue(progress: CoachProgress, context: CoachContext): boolean {
  const { settings } = context;
  const byQuestions =
    settings.breakEveryQuestions > 0 && progress.answered >= progress.nextBreakAtAnswered;
  const byMinutes =
    settings.breakEveryMinutes > 0 && sittingMinutes(context) >= progress.nextBreakAtMinutes;
  return byQuestions || byMinutes || nearParentLimit(progress, context);
}

function withinLimitWarning(context: CoachContext): boolean {
  const limit = context.sessionLimitMinutes;
  return (
    limit !== null &&
    limit > COACH_LIMIT_WARNING_MINUTES * 2 &&
    context.moduleSessionMinutes >= limit - COACH_LIMIT_WARNING_MINUTES &&
    context.moduleSessionMinutes < limit
  );
}

function nearParentLimit(progress: CoachProgress, context: CoachContext): boolean {
  return !progress.limitWarned && withinLimitWarning(context);
}

function breakCard(progress: CoachProgress, context: CoachContext): CoachDecision {
  const minutes = Math.floor(sittingMinutes(context));
  const nearLimit = withinLimitWarning(context);
  const limitLeft = context.sessionLimitMinutes
    ? Math.max(1, Math.ceil(context.sessionLimitMinutes - context.moduleSessionMinutes))
    : 0;
  const body = nearLimit
    ? `恭喜你，${countLine(progress)}！再过 ${limitLeft} 分钟就到家长定的休息时间了，现在休息一下刚刚好。`
    : `恭喜你，${countLine(progress)}${minutes >= 1 ? `，认真练了 ${minutes} 分钟` : ""}！站起来动一动、喝口水，休息几分钟再回来吧。`;
  const tip = context.settings.funFacts
    ? (BREAK_TIPS[(progress.answered + progress.rounds) % BREAK_TIPS.length]?.text ?? null)
    : null;
  return {
    progress: {
      ...progress,
      breakAnnounced: false,
      limitWarned: progress.limitWarned || nearLimit,
      nextBreakAtAnswered: progress.answered + context.settings.breakEveryQuestions,
      nextBreakAtMinutes: sittingMinutes(context) + context.settings.breakEveryMinutes,
    },
    toast: null,
    card: { kind: "break", title: "休息一下怎么样？", body, tip },
  };
}

function rotationDue(
  moduleId: string,
  progress: CoachProgress,
  context: CoachContext,
): TrainingGroupId | null {
  const group = trainingGroupOf(moduleId);
  const every = context.settings.rotationMinutes;
  if (!group || every <= 0 || context.otherGroupModules.length === 0) return null;
  const minutes = context.groupMinutes[group];
  return minutes >= progress.rotationPromptedAt[group] + every ? group : null;
}

function rotationCard(
  group: TrainingGroupId,
  progress: CoachProgress,
  context: CoachContext,
): CoachDecision {
  const minutes = Math.floor(context.groupMinutes[group]);
  const target = TRAINING_GROUP_LABELS[otherTrainingGroup(group)];
  return {
    progress: {
      ...progress,
      rotationPromptedAt: { ...progress.rotationPromptedAt, [group]: minutes },
    },
    toast: null,
    card: {
      kind: "rotate",
      title: "换个花样练练吧",
      body: `你已经做了 ${minutes} 分钟${TRAINING_GROUP_LABELS[group]}，真棒！换到${target}试试，让大脑换个方式动一动。`,
      targetGroupLabel: target,
      targets: context.otherGroupModules.slice(0, 2),
    },
  };
}

function factCard(
  moduleId: string,
  progress: CoachProgress,
  context: CoachContext,
): CoachDecision | null {
  if (!context.settings.funFacts) return null;
  if (progress.lastFactAt !== null && context.nowMs - progress.lastFactAt < COACH_FACT_INTERVAL_MS)
    return null;
  const fact = nextFact(moduleId, progress.shownFactIds);
  if (!fact) return null;
  const shown = progress.shownFactIds.includes(fact.id)
    ? [fact.id]
    : [...progress.shownFactIds, fact.id];
  const encouragement = pickLine(ROUND_END_LINES, progress.rounds + progress.answered);
  return {
    progress: { ...progress, lastFactAt: context.nowMs, shownFactIds: shown.slice(-100) },
    toast: null,
    card: { kind: "fact", title: `${encouragement}${countLine(progress)}。`, fact },
  };
}

/** A natural break: a card if something is worth saying, in order break, switch group, fact. */
function atNaturalBreak(
  moduleId: string,
  progress: CoachProgress,
  context: CoachContext,
  allowFact = true,
): CoachDecision | null {
  if (progress.breakAnnounced || breakDue(progress, context)) return breakCard(progress, context);
  const group = rotationDue(moduleId, progress, context);
  if (group) return rotationCard(group, progress, context);
  return allowFact ? factCard(moduleId, progress, context) : null;
}

/**
 * Decides what, if anything, the coach says after one training event.
 * It suggests and never blocks: the parent's limits stay in the time guard.
 */
export function decideCoachResponse(
  previous: CoachProgress,
  event: TrainingEvent,
  context: CoachContext,
): CoachDecision {
  const progress: CoachProgress = { ...previous, lastEventAt: context.nowMs };

  if (event.type === "round-start") {
    if (progress.greeted) return { progress, toast: null, card: null };
    return {
      progress: { ...progress, greeted: true },
      toast: pickLine(START_LINES, context.nowMs / 1000),
      card: null,
    };
  }

  if (event.type === "round-end") {
    const ended = { ...progress, rounds: progress.rounds + 1 };
    const decision = atNaturalBreak(event.moduleId, ended, context);
    if (decision) return decision;
    return {
      progress: ended,
      toast: `${pickLine(ROUND_END_LINES, ended.rounds)}${countLine(ended)}。`,
      card: null,
    };
  }

  const answered = { ...progress, answered: progress.answered + 1 };

  // The question after the "再做一道" note: the module is waiting, so offer the break now.
  if (progress.breakAnnounced && event.waitsForChild) return breakCard(answered, context);

  if (!answered.breakAnnounced && breakDue(answered, context)) {
    const nearLimit = nearParentLimit(answered, context);
    const lead =
      answered.answered >= answered.nextBreakAtAnswered && context.settings.breakEveryQuestions > 0
        ? `恭喜你，${countLine(answered)}！`
        : `你已经认真练了 ${Math.max(1, Math.floor(sittingMinutes(context)))} 分钟啦！`;
    const ask = event.waitsForChild
      ? "再做一道，我们休息一下怎么样？"
      : "做完这一轮，我们休息一下怎么样？";
    return {
      progress: {
        ...answered,
        breakAnnounced: true,
        limitWarned: answered.limitWarned || nearLimit,
      },
      toast: `${lead}${ask}`,
      card: null,
    };
  }

  if (event.waitsForChild && !answered.breakAnnounced) {
    // Between questions a fact comes only now and then, never right at the first question.
    const allowFact = answered.answered % COACH_FACT_EVERY_ANSWERS === 0;
    const decision = atNaturalBreak(event.moduleId, answered, context, allowFact);
    if (decision) return decision;
  }

  if (answered.answered % COACH_MILESTONE_EVERY === 0) {
    return { progress: answered, toast: `恭喜你，${countLine(answered)}！`, card: null };
  }
  return { progress: answered, toast: null, card: null };
}
