// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { buildTodayPlan, nextTodayItem } from "./today-plan";

const modules = [
  { id: "schulte-grid", name: "舒尔特方格" },
  { id: "language-learning", name: "语言学习" },
  { id: "flashcards", name: "记忆卡片" },
  { id: "number-memory", name: "数字记忆" },
  { id: "arithmetic", name: "心算训练" },
  { id: "memory-palace", name: "记忆宫殿" },
];

describe("buildTodayPlan", () => {
  it("uses the parent's tasks first, with their minutes", () => {
    const plan = buildTodayPlan({
      modules,
      parentTasks: [{ title: "每天心算", moduleId: "arithmetic", targetMinutes: 5 }],
      usedMinutes: { arithmetic: 6 },
    });
    expect(plan).toEqual([
      {
        moduleId: "arithmetic",
        title: "每天心算",
        targetMinutes: 5,
        usedMinutes: 6,
        done: true,
        fromParent: true,
      },
    ]);
  });

  it("skips parent tasks for modules the child can't open", () => {
    const plan = buildTodayPlan({
      modules: modules.slice(0, 2),
      parentTasks: [{ title: "心算", moduleId: "arithmetic", targetMinutes: 5 }],
      usedMinutes: {},
    });
    expect(plan.every((entry) => !entry.fromParent)).toBe(true);
  });

  it("alternates the two groups, starting with the one used less today", () => {
    const plan = buildTodayPlan({
      modules,
      parentTasks: [],
      usedMinutes: { "language-learning": 12 },
    });
    expect(plan.map((entry) => entry.moduleId)).toEqual([
      "schulte-grid",
      "flashcards",
      "number-memory",
    ]);
  });

  it("does not always start with the same module", () => {
    const fresh = buildTodayPlan({ modules, parentTasks: [], usedMinutes: {} });
    const later = buildTodayPlan({
      modules,
      parentTasks: [],
      usedMinutes: { "language-learning": 10, "schulte-grid": 10 },
    });
    expect(nextTodayItem(fresh)?.moduleId).toBe("language-learning");
    expect(nextTodayItem(later)?.moduleId).not.toBe("language-learning");
  });

  it("recommends nothing once everything is done", () => {
    const plan = buildTodayPlan({
      modules: modules.slice(0, 1),
      parentTasks: [],
      usedMinutes: { "schulte-grid": 30 },
    });
    expect(nextTodayItem(plan)).toBeNull();
  });

  it("puts due flashcards first, with how many are waiting", () => {
    const modules = [
      { id: "schulte-grid", name: "舒尔特方格" },
      { id: "language-learning", name: "语言学习" },
      { id: "number-memory", name: "数字记忆" },
      { id: "arithmetic", name: "心算训练" },
      { id: "flashcards", name: "记忆卡片" },
    ];
    const plan = buildTodayPlan({ modules, parentTasks: [], usedMinutes: {}, dueCards: 4 });
    expect(plan).toHaveLength(3);
    expect(plan[0]).toMatchObject({ moduleId: "flashcards", note: "4 张卡片要复习" });
    expect(buildTodayPlan({ modules, parentTasks: [], usedMinutes: {} })[0]?.note).toBeUndefined();
  });
});
