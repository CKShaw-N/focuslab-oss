// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { answerMatches, lessons, saveLanguageRecord, shuffleRecallOrder } from "./learning";

describe("built-in English lessons", () => {
  it("has ten themed lessons with unique ids and at most ten items each", () => {
    expect(lessons).toHaveLength(10);
    expect(new Set(lessons.map((lesson) => lesson.id)).size).toBe(lessons.length);
    for (const lesson of lessons) {
      expect(lesson.items.length).toBeGreaterThanOrEqual(6);
      expect(lesson.items.length).toBeLessThanOrEqual(10);
    }
  });

  it("keeps the first two lessons' original items in place for saved history", () => {
    expect(lessons[0].items.slice(0, 3).map((item) => item.expression)).toEqual([
      "Hello",
      "Thank you",
      "Good morning",
    ]);
    expect(lessons[1].items.slice(0, 3).map((item) => item.expression)).toEqual([
      "Book",
      "Water",
      "School",
    ]);
  });

  it("accepts every word or phrase exactly as it is taught", () => {
    for (const lesson of lessons) {
      for (const item of lesson.items) {
        expect(answerMatches(item.expression, item.answers), item.expression).toBe(true);
        expect(item.example.length).toBeGreaterThan(0);
      }
    }
  });

  it("saves results for every built-in lesson", () => {
    const values = new Map<string, string>();
    const storage = {
      getItem: (key: string) => values.get(key) ?? null,
      setItem: (key: string, value: string) => void values.set(key, value),
    };
    for (const [index, lesson] of lessons.entries()) {
      saveLanguageRecord(storage, {
        id: `00000000-0000-4000-8000-${String(index).padStart(12, "0")}`,
        lessonId: lesson.id,
        lessonTitle: lesson.title,
        completedAt: "2026-12-21T00:00:00.000Z",
        seconds: 30,
        attempts: [{ itemIndex: 0, answer: "x", correct: false }],
      });
    }
    expect(JSON.parse(values.get("focuslab.language-learning.v1")!).records).toHaveLength(10);
  });
});

describe("recall order", () => {
  it("always changes the order of two or more items and keeps every item once", () => {
    for (let run = 0; run < 50; run++) {
      const order = shuffleRecallOrder([0, 1, 2, 3, 4]);
      expect([...order].sort()).toEqual([0, 1, 2, 3, 4]);
      expect(order).not.toEqual([0, 1, 2, 3, 4]);
    }
    expect(shuffleRecallOrder([0, 1], () => 0.99)).toEqual([1, 0]);
    expect(shuffleRecallOrder([3])).toEqual([3]);
  });
});
