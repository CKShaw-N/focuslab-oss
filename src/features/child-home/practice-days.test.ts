// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import {
  PRACTICE_DAYS_STORAGE_KEY,
  practiceWeek,
  restCardMessage,
  takeTodayCelebration,
  localDay,
  markPracticeDay,
  practiceStreak,
  readPracticeDays,
  streakMessage,
} from "./practice-days";

function memoryStorage(initial: Record<string, string> = {}) {
  const values = new Map(Object.entries(initial));
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => void values.set(key, value),
  };
}

const at = (day: string) => new Date(`${day}T10:00:00`).getTime();

describe("practice days", () => {
  it("records each day once", () => {
    const storage = memoryStorage();
    markPracticeDay(storage, at("2026-12-20"));
    markPracticeDay(storage, at("2026-12-20"));
    markPracticeDay(storage, at("2026-12-21"));
    expect(readPracticeDays(storage)).toEqual(["2026-12-20", "2026-12-21"]);
  });

  it("counts consecutive days ending today", () => {
    const days = ["2026-12-18", "2026-12-19", "2026-12-20", "2026-12-21"];
    expect(practiceStreak(days, at("2026-12-21"))).toEqual({
      days: 4,
      practisedToday: true,
      restDays: [],
    });
  });

  it("keeps yesterday's streak alive until today ends", () => {
    const days = ["2026-12-19", "2026-12-20"];
    expect(practiceStreak(days, at("2026-12-21"))).toMatchObject({
      days: 2,
      practisedToday: false,
      restDays: [],
    });
    // Two days without practice break the run even with a rest card.
    expect(practiceStreak(days, at("2026-12-23"))).toMatchObject({
      days: 0,
      practisedToday: false,
    });
  });

  it("covers one missed day a week with a rest card", () => {
    const days = ["2026-12-10", "2026-12-11", "2026-12-13", "2026-12-14"];
    expect(practiceStreak(days, at("2026-12-14"))).toEqual({
      days: 4,
      practisedToday: true,
      restDays: ["2026-12-12"],
    });
    // A second gap within the same week ends the run there.
    const twoGaps = ["2026-12-09", "2026-12-11", "2026-12-13", "2026-12-14"];
    expect(practiceStreak(twoGaps, at("2026-12-14"))).toMatchObject({
      days: 3,
      restDays: ["2026-12-12"],
    });
    // Gaps a week apart are both covered.
    const weekApart = [
      "2026-12-01",
      "2026-12-03",
      "2026-12-04",
      "2026-12-05",
      "2026-12-06",
      "2026-12-07",
      "2026-12-08",
      "2026-12-09",
      "2026-12-11",
    ];
    expect(practiceStreak(weekApart, at("2026-12-11"))).toMatchObject({
      days: 9,
      restDays: ["2026-12-10", "2026-12-02"],
    });
  });

  it("crosses month and year ends", () => {
    const days = ["2026-12-31", "2027-01-01"];
    expect(practiceStreak(days, at("2027-01-01")).days).toBe(2);
    expect(localDay(at("2027-01-01"))).toBe("2027-01-01");
  });

  it("ignores damaged storage", () => {
    const storage = memoryStorage({ [PRACTICE_DAYS_STORAGE_KEY]: "{oops" });
    expect(readPracticeDays(storage)).toEqual([]);
  });

  it("words the message for a child", () => {
    expect(streakMessage({ days: 0, practisedToday: false })).toBeNull();
    expect(streakMessage({ days: 1, practisedToday: true })).toBe("今天已经练过了");
    expect(streakMessage({ days: 5, practisedToday: true })).toBe("已经连续练了 5 天");
    expect(streakMessage({ days: 7, practisedToday: true })).toBe(
      "连续练了 7 天，得到“7 天徽章”！",
    );
    expect(streakMessage({ days: 7, practisedToday: false })).toBe(
      "已经连续练了 7 天，今天练一会儿就能接上",
    );
    expect(streakMessage({ days: 3, practisedToday: false })).toBe(
      "已经连续练了 3 天，今天练一会儿就能接上",
    );
  });

  it("marks this week's days", () => {
    // 2026-12-16 is a Wednesday.
    const week = practiceWeek(["2026-12-14", "2026-12-16"], at("2026-12-16"));
    expect(week.map((entry) => entry.label).join("")).toBe("一二三四五六日");
    expect(week.map((entry) => entry.state)).toEqual([
      "done",
      "rest",
      "done",
      "later",
      "later",
      "later",
      "later",
    ]);
    expect(practiceWeek([], at("2026-12-16"))[2]?.state).toBe("today");
    expect(practiceWeek([], at("2026-12-16"))[0]?.state).toBe("missed");
  });

  it("mentions a rest card used in the last two days", () => {
    const streak = practiceStreak(["2026-12-19", "2026-12-21"], at("2026-12-21"));
    expect(restCardMessage(streak, at("2026-12-21"))).toContain("休息卡");
    const old = practiceStreak(
      ["2026-12-15", "2026-12-17", "2026-12-18", "2026-12-19", "2026-12-20", "2026-12-21"],
      at("2026-12-21"),
    );
    expect(restCardMessage(old, at("2026-12-21"))).toBeNull();
  });

  it("cheers once per day, only after today counts", () => {
    const storage = memoryStorage();
    expect(takeTodayCelebration(storage, at("2026-12-21"))).toBeNull();
    markPracticeDay(storage, at("2026-12-20"));
    markPracticeDay(storage, at("2026-12-21"));
    expect(takeTodayCelebration(storage, at("2026-12-21"))).toMatchObject({ days: 2 });
    expect(takeTodayCelebration(storage, at("2026-12-21"))).toBeNull();
  });
});
