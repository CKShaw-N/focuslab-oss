// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import { CUSTOM_LESSONS_KEY, type CustomLesson } from "./custom-lessons";
import {
  deleteCustomCourse,
  exportCourseBackup,
  mergeCourseBackup,
  parseCourseBackup,
} from "./course-backup";
const lesson: CustomLesson = {
  id: "ai-4f91a3bb-e4c4-44e9-8f96-88ca42b357de",
  title: "课程",
  items: [
    {
      expression: "Hello",
      meaning: "你好",
      example: "Hello!",
      prompt: "你好怎么说",
      answers: ["hello"],
    },
  ],
};
function store() {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => {
      data.set(key, value);
    },
  };
}
describe("language course backup", () => {
  it("refuses an over-capacity merge without a partial write", () => {
    const storage = store();
    const full = Array.from({ length: 100 }, (_, index) => ({ ...lesson, id: `ai-00000000-0000-4000-8000-${String(index).padStart(12, "0")}` }));
    mergeCourseBackup(storage, full);
    const before = storage.getItem(CUSTOM_LESSONS_KEY);
    expect(() => mergeCourseBackup(storage, [lesson])).toThrow();
    expect(storage.getItem(CUSTOM_LESSONS_KEY)).toBe(before);
  });
  it("refuses oversized backup input before parsing", () => {
    expect(() => parseCourseBackup(" ".repeat(8 * 1024 * 1024 + 1))).toThrow("8MB");
  });
  it("round-trips courses without adding private configuration", () => {
    const raw = exportCourseBackup([lesson]);
    expect(parseCourseBackup(raw)).toEqual([lesson]);
    expect(raw).not.toContain("apiKey");
  });
  it("merges without overwriting same-id local content", () => {
    const storage = store();
    mergeCourseBackup(storage, [lesson]);
    const result = mergeCourseBackup(storage, [{ ...lesson, title: "changed" }]);
    expect(result.skipped).toBe(1);
    expect(result.lessons[0]?.title).toBe("课程");
  });
  it("rejects duplicate ids and future backup versions", () => {
    expect(() => exportCourseBackup([lesson, lesson])).toThrow();
    expect(() =>
      parseCourseBackup(exportCourseBackup([lesson]).replace('"version": 1', '"version": 99')),
    ).toThrow();
  });
  it("preserves corrupt local data on merge and deletion", () => {
    const storage = store();
    storage.setItem(CUSTOM_LESSONS_KEY, "broken");
    expect(() => mergeCourseBackup(storage, [lesson])).toThrow();
    expect(() => deleteCustomCourse(storage, lesson)).toThrow();
    expect(storage.getItem(CUSTOM_LESSONS_KEY)).toBe("broken");
  });
  it("rejects stale deletion and leaves learning history untouched", () => {
    const storage = store();
    storage.setItem("focuslab.language-learning.v1", "history");
    mergeCourseBackup(storage, [lesson]);
    expect(() => deleteCustomCourse(storage, { ...lesson, title: "stale" })).toThrow();
    expect(deleteCustomCourse(storage, lesson)).toEqual([]);
    expect(storage.getItem("focuslab.language-learning.v1")).toBe("history");
  });
  it("surfaces write failure and never reports success", () => {
    expect(() =>
      mergeCourseBackup(
        {
          getItem: () => null,
          setItem: () => {
            throw new Error("quota");
          },
        },
        [lesson],
      ),
    ).toThrow("quota");
  });
});
