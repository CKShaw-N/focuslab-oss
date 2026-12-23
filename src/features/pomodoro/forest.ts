// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

/**
 * The focus collection: every finished focus round adds one item to the theme the child
 * picked — a tree to 我的小森林 or a planet to 我的小星系 — kept in this browser.
 * The timer already counts finished rounds; the collection follows that count, so a round
 * that ended while the page was closed still counts the next time the page opens.
 */
export const FOREST_STORAGE_KEY = "focuslab.focus-forest.v1";
export const FOCUS_THEME_STORAGE_KEY = "focuslab.focus-theme.v1";
const MAX_DAYS = 400;

export const FOCUS_THEMES = ["tree", "planet"] as const;
export type FocusTheme = (typeof FOCUS_THEMES)[number];

export const FOCUS_THEME_LABELS: Record<
  FocusTheme,
  { name: string; collection: string; unit: string }
> = {
  tree: { name: "小树", collection: "我的小森林", unit: "棵" },
  planet: { name: "星球", collection: "我的小星系", unit: "颗" },
};

const daySchema = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);
const shelfSchema = z
  .object({
    total: z.number().int().nonnegative(),
    days: z.record(daySchema, z.number().int().nonnegative()),
  })
  .strict();
const emptyShelf = () => ({ total: 0, days: {} });

const v1Schema = z
  .object({
    schemaVersion: z.literal(1),
    seenCompleted: z.number().int().nonnegative(),
    total: z.number().int().nonnegative(),
    days: z.record(daySchema, z.number().int().nonnegative()),
  })
  .strict();

const v2Schema = z
  .object({
    schemaVersion: z.literal(2),
    /** The timer's finished-round count when the collection was last brought up to date. */
    seenCompleted: z.number().int().nonnegative(),
    shelves: z.object({ tree: shelfSchema, planet: shelfSchema }).strict(),
  })
  .strict();

export type Forest = z.infer<typeof v2Schema>;
type StoragePort = Pick<Storage, "getItem" | "setItem">;

function localDay(nowMs: number): string {
  const date = new Date(nowMs);
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  return `${date.getFullYear()}-${month}-${day}`;
}

export function readForest(storage: Pick<Storage, "getItem">): Forest | null {
  try {
    const raw = storage.getItem(FOREST_STORAGE_KEY);
    if (raw === null) return null;
    const data: unknown = JSON.parse(raw);
    const v2 = v2Schema.safeParse(data);
    if (v2.success) return v2.data;
    // The first version only knew trees.
    const v1 = v1Schema.parse(data);
    return {
      schemaVersion: 2,
      seenCompleted: v1.seenCompleted,
      shelves: { tree: { total: v1.total, days: v1.days }, planet: emptyShelf() },
    };
  } catch {
    return null;
  }
}

export function readFocusTheme(storage: Pick<Storage, "getItem">): FocusTheme {
  try {
    const value = storage.getItem(FOCUS_THEME_STORAGE_KEY);
    return (FOCUS_THEMES as readonly string[]).includes(value ?? "")
      ? (value as FocusTheme)
      : "tree";
  } catch {
    return "tree";
  }
}

export function saveFocusTheme(storage: Pick<Storage, "setItem">, theme: FocusTheme): void {
  try {
    storage.setItem(FOCUS_THEME_STORAGE_KEY, theme);
  } catch {
    // The choice just won't be remembered.
  }
}

function storedAsVersion1(storage: Pick<Storage, "getItem">): boolean {
  try {
    return v1Schema.safeParse(JSON.parse(storage.getItem(FOREST_STORAGE_KEY) ?? "null")).success;
  } catch {
    return false;
  }
}

/** Adds an item to the theme's shelf for each round finished since last time. */
export function syncForest(
  storage: StoragePort,
  completed: number,
  nowMs: number,
  theme: FocusTheme = "tree",
): Forest {
  const current = readForest(storage);
  let next: Forest;
  if (!current) {
    // First visit: rounds finished before the collection existed count as trees, in the total only.
    next = {
      schemaVersion: 2,
      seenCompleted: completed,
      shelves: { tree: { total: completed, days: {} }, planet: emptyShelf() },
    };
  } else if (completed < current.seenCompleted) {
    // The timer was cleared; start following its new count.
    next = { ...current, seenCompleted: completed };
  } else if (completed === current.seenCompleted) {
    // Nothing new. Write only to move a first-version store to the current shape.
    if (!storedAsVersion1(storage)) return current;
    next = current;
  } else {
    const added = completed - current.seenCompleted;
    const today = localDay(nowMs);
    const shelf = current.shelves[theme];
    const days = Object.fromEntries(
      Object.entries({ ...shelf.days, [today]: (shelf.days[today] ?? 0) + added })
        .toSorted(([a], [b]) => a.localeCompare(b))
        .slice(-MAX_DAYS),
    );
    next = {
      ...current,
      seenCompleted: completed,
      shelves: { ...current.shelves, [theme]: { total: shelf.total + added, days } },
    };
  }
  try {
    storage.setItem(FOREST_STORAGE_KEY, JSON.stringify(next));
  } catch {
    // Storage full or blocked: the timer itself still works.
  }
  return next;
}

export function treesToday(
  forest: Forest | null,
  nowMs: number,
  theme: FocusTheme = "tree",
): number {
  return forest?.shelves[theme].days[localDay(nowMs)] ?? 0;
}

export function collectionTotal(forest: Forest | null, theme: FocusTheme = "tree"): number {
  return forest?.shelves[theme].total ?? 0;
}

/** 0 start, 1–3 growing, 4 complete. */
export type TreeStage = 0 | 1 | 2 | 3 | 4;

export function treeStage(progress: number): TreeStage {
  if (!Number.isFinite(progress) || progress <= 0) return 0;
  if (progress >= 1) return 4;
  return Math.min(3, Math.floor(progress * 4) + 1) as TreeStage;
}
