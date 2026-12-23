// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

/**
 * Days on which the child practised, kept in this browser, so the home can say
 * "已经连续练了 3 天". Only the dates are kept, at most the last 400.
 */
export const PRACTICE_DAYS_STORAGE_KEY = "focuslab.practice-days.v1";
/** A day counts once this much training time has been recorded. */
export const PRACTICE_DAY_MIN_SECONDS = 60;
const MAX_DAYS = 400;

const daySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const storeSchema = z.object({ schemaVersion: z.literal(1), days: z.array(daySchema) }).strict();

type StoragePort = Pick<Storage, "getItem" | "setItem">;

export function localDay(nowMs: number): string {
  const date = new Date(nowMs);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

function previousDay(day: string): string {
  const [year, month, date] = day.split("-").map(Number) as [number, number, number];
  // Noon avoids daylight-saving edges.
  return localDay(new Date(year, month - 1, date - 1, 12).getTime());
}

export function readPracticeDays(storage: Pick<Storage, "getItem">): readonly string[] {
  try {
    const raw = storage.getItem(PRACTICE_DAYS_STORAGE_KEY);
    if (raw === null) return [];
    return storeSchema.parse(JSON.parse(raw)).days;
  } catch {
    return [];
  }
}

/** Marks today as practised. Returns the stored days. */
export function markPracticeDay(storage: StoragePort, nowMs: number): readonly string[] {
  const today = localDay(nowMs);
  const days = readPracticeDays(storage);
  if (days.includes(today)) return days;
  const next = [...days, today].toSorted().slice(-MAX_DAYS);
  try {
    storage.setItem(PRACTICE_DAYS_STORAGE_KEY, JSON.stringify({ schemaVersion: 1, days: next }));
  } catch {
    // Storage full or blocked: the streak is a nice extra, training goes on.
  }
  return next;
}

export interface PracticeStreak {
  /** Practice days in the current run, ending today, or yesterday if today has no practice yet. */
  readonly days: number;
  readonly practisedToday: boolean;
  /** Missed days that a rest card covered inside the run, newest first. */
  readonly restDays?: readonly string[];
}

/** One rest card per week: a run survives a single missed day if no other was covered in the 6 days before. */
export const REST_CARD_GAP_DAYS = 7;

function dayNumber(day: string): number {
  const [year, month, date] = day.split("-").map(Number) as [number, number, number];
  return Math.round(Date.UTC(year, month - 1, date) / 86_400_000);
}

export function practiceStreak(days: readonly string[], nowMs: number): PracticeStreak {
  const set = new Set(days);
  const today = localDay(nowMs);
  const practisedToday = set.has(today);
  let cursor = practisedToday ? today : previousDay(today);
  let count = 0;
  const restDays: string[] = [];
  for (;;) {
    if (set.has(cursor)) {
      count += 1;
      cursor = previousDay(cursor);
      continue;
    }
    // A single missed day between two practice days can be covered by this week's rest card.
    const before = previousDay(cursor);
    const lastRest = restDays.at(-1);
    const cardFree = !lastRest || dayNumber(lastRest) - dayNumber(cursor) >= REST_CARD_GAP_DAYS;
    if (set.has(before) && cardFree) {
      restDays.push(cursor);
      cursor = before;
      continue;
    }
    break;
  }
  return count === 0
    ? { days: 0, practisedToday, restDays: [] }
    : { days: count, practisedToday, restDays };
}

export type WeekDayState = "done" | "rest" | "missed" | "today" | "later";

export interface WeekDay {
  readonly day: string;
  /** 一 to 日. */
  readonly label: string;
  readonly state: WeekDayState;
}

const WEEKDAY_LABELS = ["一", "二", "三", "四", "五", "六", "日"] as const;

/** Monday to Sunday of this week, each marked practised, covered by a rest card, missed or still to come. */
export function practiceWeek(days: readonly string[], nowMs: number): readonly WeekDay[] {
  const set = new Set(days);
  const rest = new Set(practiceStreak(days, nowMs).restDays ?? []);
  const today = localDay(nowMs);
  const now = new Date(nowMs);
  const mondayOffset = (now.getDay() + 6) % 7;
  return WEEKDAY_LABELS.map((label, index) => {
    const day = localDay(
      new Date(
        now.getFullYear(),
        now.getMonth(),
        now.getDate() - mondayOffset + index,
        12,
      ).getTime(),
    );
    const state: WeekDayState = set.has(day)
      ? "done"
      : rest.has(day)
        ? "rest"
        : day === today
          ? "today"
          : day > today
            ? "later"
            : "missed";
    return { day, label, state };
  });
}

/** Streak lengths that earn a badge. */
export const STREAK_MILESTONES = [3, 7, 14, 30, 60, 100] as const;

/** The badge earned today, if today's practice just reached a milestone. */
export function milestoneToday(streak: PracticeStreak): number | null {
  if (!streak.practisedToday) return null;
  return (STREAK_MILESTONES as readonly number[]).includes(streak.days) ? streak.days : null;
}

/** The line under "今天做什么", or null when there is nothing to celebrate yet. */
export function streakMessage(streak: PracticeStreak): string | null {
  if (streak.days === 0) return null;
  if (streak.practisedToday) {
    const badge = milestoneToday(streak);
    if (badge) return `连续练了 ${badge} 天，得到“${badge} 天徽章”！`;
    return streak.days === 1 ? "今天已经练过了" : `已经连续练了 ${streak.days} 天`;
  }
  return `已经连续练了 ${streak.days} 天，今天练一会儿就能接上`;
}

/** Shown when a rest card kept the run going in the last two days. */
export function restCardMessage(streak: PracticeStreak, nowMs: number): string | null {
  const latest = streak.restDays?.[0];
  if (!latest || streak.days === 0) return null;
  const today = localDay(nowMs);
  const yesterday = previousDay(today);
  if (latest !== yesterday && latest !== previousDay(yesterday)) return null;
  return "用了一张休息卡，连续天数保住了。每周有一张。";
}

export const STREAK_CELEBRATED_KEY = "focuslab.streak-celebrated.v1";

/** The streak to cheer at the end of a round: today counts and has not been cheered yet. */
export function peekTodayCelebration(
  storage: Pick<Storage, "getItem">,
  nowMs: number,
): PracticeStreak | null {
  try {
    if (storage.getItem(STREAK_CELEBRATED_KEY) === localDay(nowMs)) return null;
    const streak = practiceStreak(readPracticeDays(storage), nowMs);
    return streak.practisedToday ? streak : null;
  } catch {
    return null;
  }
}

export function markTodayCelebrated(storage: StoragePort, nowMs: number): void {
  try {
    storage.setItem(STREAK_CELEBRATED_KEY, localDay(nowMs));
  } catch {
    // Blocked storage: the cheer may show again, which is harmless.
  }
}

/** Peek and mark in one step. */
export function takeTodayCelebration(storage: StoragePort, nowMs: number): PracticeStreak | null {
  const streak = peekTodayCelebration(storage, nowMs);
  if (streak) markTodayCelebrated(storage, nowMs);
  return streak;
}
