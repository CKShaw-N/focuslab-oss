// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import { CUSTOM_LESSONS_KEY, importLanguageCourse, loadCustomLessons } from "./custom-lessons";
import { languageHistorySchema } from "./learning";
const id = "4f91a3bb-e4c4-44e9-8f96-88ca42b357de";
const content = {
  kind: "language",
  title: "课程",
  items: [
    {
      expression: "Hello",
      meaning: "你好",
      example: "Hello, Anna!",
      practiceQuestion: "说你好",
      answer: "Hello",
    },
  ],
};
function storage() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
}
describe("custom language courses", () => {
  it("imports once and maps the practice question and answer", () => {
    const store = storage();
    importLanguageCourse(store, id, content);
    importLanguageCourse(store, id, content);
    expect(loadCustomLessons(store)).toHaveLength(1);
    expect(loadCustomLessons(store)[0]?.items[0]).toMatchObject({
      prompt: "说你好",
      answers: ["Hello"],
    });
  });
  it("refuses a changed payload for an existing course id", () => {
    const store = storage();
    importLanguageCourse(store, id, content);
    expect(() => importLanguageCourse(store, id, { ...content, title: "不同课程" })).toThrow();
    expect(loadCustomLessons(store)[0]?.title).toBe("课程");
  });
  it.each(["{broken", '{"schemaVersion":99,"lessons":[]}'])(
    "preserves unsupported data %s",
    (raw) => {
      const store = storage();
      store.setItem(CUSTOM_LESSONS_KEY, raw);
      expect(() => importLanguageCourse(store, id, content)).toThrow();
      expect(store.getItem(CUSTOM_LESSONS_KEY)).toBe(raw);
    },
  );
  it("rejects answers that cannot fit the learner input", () => {
    const store = storage();
    expect(() =>
      importLanguageCourse(store, id, {
        ...content,
        items: [{ ...content.items[0], answer: "a".repeat(201) }],
      }),
    ).toThrow();
    expect(loadCustomLessons(store)).toHaveLength(0);
  });
  it("does not report successful import after a failed write", () => {
    expect(() =>
      importLanguageCourse(
        {
          getItem: () => null,
          setItem: () => {
            throw new Error("quota");
          },
        },
        id,
        content,
      ),
    ).toThrow("quota");
  });
  it("accepts older records and up to ten custom-course answers", () => {
    const base = {
      id,
      completedAt: "2026-09-29T00:00:00.000Z",
      seconds: 1,
      attempts: [{ itemIndex: 0, answer: "hello", correct: true }],
    };
    expect(
      languageHistorySchema.safeParse({
        schemaVersion: 1,
        records: [{ ...base, lessonId: "greetings" }],
      }).success,
    ).toBe(true);
    expect(
      languageHistorySchema.safeParse({
        schemaVersion: 1,
        records: [
          {
            ...base,
            lessonId: `ai-${id}`,
            lessonTitle: "课程",
            attempts: Array.from({ length: 10 }, (_, itemIndex) => ({
              itemIndex,
              answer: "yes",
              correct: true,
            })),
          },
        ],
      }).success,
    ).toBe(true);
  });
});
