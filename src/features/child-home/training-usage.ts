// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

import { PRACTICE_DAY_MIN_SECONDS, markPracticeDay } from "./practice-days";

/**
 * How long the child has spent inside each training module today, kept in this browser.
 * The parent's daily and per-session limits are checked against it while a module is open,
 * so ending a round early, not saving, or reloading no longer resets the clock.
 */
export const TRAINING_USAGE_STORAGE_KEY = "focuslab.training-usage.v1";
/** A break this long starts a new session for the per-session limit. */
export const TRAINING_SESSION_BREAK_MS = 10 * 60_000;
/** Longest gap one tick may add, so a sleeping tab doesn't count as training. */
export const TRAINING_MAX_TICK_MS = 15_000;

const moduleUsageSchema = z
  .object({
    usedSeconds: z.number().finite().nonnegative(),
    sessionSeconds: z.number().finite().nonnegative(),
    lastActiveAt: z.number().finite().nonnegative(),
  })
  .strict();

const usageSchema = z
  .object({
    schemaVersion: z.literal(1),
    day: z.string().regex(/^\d{4}-\d{2}-\d{2}$/),
    modules: z.record(z.string().max(80), moduleUsageSchema),
  })
  .strict();

type TrainingUsage = z.infer<typeof usageSchema>;
type StoragePort = Pick<Storage, "getItem" | "setItem">;

export interface ModuleUsage {
  readonly usedTodayMinutes: number;
  readonly sessionMinutes: number;
}

function localDay(nowMs: number): string {
  const date = new Date(nowMs);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function load(storage: StoragePort, nowMs: number): TrainingUsage {
  const empty: TrainingUsage = { schemaVersion: 1, day: localDay(nowMs), modules: {} };
  try {
    const raw = storage.getItem(TRAINING_USAGE_STORAGE_KEY);
    if (raw === null) return empty;
    const parsed = usageSchema.parse(JSON.parse(raw));
    return parsed.day === empty.day ? parsed : empty;
  } catch {
    return empty;
  }
}

function toModuleUsage(
  entry: z.infer<typeof moduleUsageSchema> | undefined,
  nowMs: number,
): ModuleUsage {
  if (!entry) return { usedTodayMinutes: 0, sessionMinutes: 0 };
  const onBreak = nowMs - entry.lastActiveAt >= TRAINING_SESSION_BREAK_MS;
  return {
    usedTodayMinutes: entry.usedSeconds / 60,
    sessionMinutes: onBreak ? 0 : entry.sessionSeconds / 60,
  };
}

export function readModuleUsage(
  storage: StoragePort,
  moduleId: string,
  nowMs: number,
): ModuleUsage {
  return toModuleUsage(load(storage, nowMs).modules[moduleId], nowMs);
}

/** Adds the time since the last tick (capped) to today's usage for one module. */
export function recordModuleUsage(
  storage: StoragePort,
  moduleId: string,
  elapsedMs: number,
  nowMs: number,
): ModuleUsage {
  const usage = load(storage, nowMs);
  const previous = usage.modules[moduleId];
  const addedSeconds = Math.min(Math.max(0, elapsedMs), TRAINING_MAX_TICK_MS) / 1000;
  const onBreak = !previous || nowMs - previous.lastActiveAt >= TRAINING_SESSION_BREAK_MS;
  const next = {
    usedSeconds: (previous?.usedSeconds ?? 0) + addedSeconds,
    sessionSeconds: (onBreak ? 0 : previous.sessionSeconds) + addedSeconds,
    lastActiveAt: nowMs,
  };
  const updated: TrainingUsage = { ...usage, modules: { ...usage.modules, [moduleId]: next } };
  try {
    storage.setItem(TRAINING_USAGE_STORAGE_KEY, JSON.stringify(updated));
  } catch {
    // Storage full or blocked: still enforce limits for this page with the in-memory value.
  }
  const totalSeconds = Object.values(updated.modules).reduce(
    (sum, entry) => sum + entry.usedSeconds,
    0,
  );
  if (totalSeconds >= PRACTICE_DAY_MIN_SECONDS) markPracticeDay(storage, nowMs);
  return toModuleUsage(next, nowMs);
}

/** Today's usage for every module that has any, e.g. to add up time per training group. */
export function readAllModuleUsage(
  storage: StoragePort,
  nowMs: number,
): Readonly<Record<string, ModuleUsage>> {
  const usage = load(storage, nowMs);
  return Object.fromEntries(
    Object.entries(usage.modules).map(([moduleId, entry]) => [
      moduleId,
      toModuleUsage(entry, nowMs),
    ]),
  );
}
