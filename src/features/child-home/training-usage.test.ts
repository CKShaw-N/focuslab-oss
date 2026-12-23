// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import {
  TRAINING_SESSION_BREAK_MS,
  TRAINING_USAGE_STORAGE_KEY,
  readModuleUsage,
  recordModuleUsage,
} from "./training-usage";

function memoryStorage() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  };
}

const start = new Date(2026, 11, 21, 9, 0, 0).getTime();

describe("training usage ledger", () => {
  it("adds up time per module and per session", () => {
    const storage = memoryStorage();
    let now = start;
    for (let tick = 0; tick < 12; tick += 1) {
      now += 5_000;
      recordModuleUsage(storage, "arithmetic", 5_000, now);
    }
    expect(readModuleUsage(storage, "arithmetic", now)).toEqual({
      usedTodayMinutes: 1,
      sessionMinutes: 1,
    });
    expect(readModuleUsage(storage, "flashcards", now).usedTodayMinutes).toBe(0);
  });

  it("caps a long gap, such as a sleeping tab", () => {
    const storage = memoryStorage();
    const usage = recordModuleUsage(storage, "arithmetic", 60 * 60_000, start);
    expect(usage.usedTodayMinutes).toBeLessThan(1);
  });

  it("starts a new session after a break but keeps the daily total", () => {
    const storage = memoryStorage();
    recordModuleUsage(storage, "arithmetic", 10_000, start);
    const later = start + TRAINING_SESSION_BREAK_MS + 1;
    expect(readModuleUsage(storage, "arithmetic", later).sessionMinutes).toBe(0);
    const usage = recordModuleUsage(storage, "arithmetic", 5_000, later);
    expect(usage.sessionMinutes).toBeCloseTo(5 / 60);
    expect(usage.usedTodayMinutes).toBeCloseTo(15 / 60);
  });

  it("resets on a new local day and survives broken storage", () => {
    const storage = memoryStorage();
    recordModuleUsage(storage, "arithmetic", 10_000, start);
    const tomorrow = new Date(2026, 11, 22, 9, 0, 0).getTime();
    expect(readModuleUsage(storage, "arithmetic", tomorrow).usedTodayMinutes).toBe(0);
    storage.setItem(TRAINING_USAGE_STORAGE_KEY, "{broken");
    expect(readModuleUsage(storage, "arithmetic", start).usedTodayMinutes).toBe(0);
  });
});
