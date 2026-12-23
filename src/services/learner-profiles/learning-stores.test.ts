// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { beforeEach, expect, it } from "vitest";
import { changeProfile, readProfileRegistry } from "@/modules/learner-profiles/profiles";
import {
  LANGUAGE_STORAGE_KEY,
  loadLanguageHistory,
  saveLanguageRecord,
} from "@/modules/language-learning/learning";
import {
  CUSTOM_LESSONS_KEY,
  importLanguageCourse,
  loadCustomLessons,
} from "@/modules/language-learning/custom-lessons";
import {
  exportCourseBackup,
  parseCourseBackup,
  mergeCourseBackup,
  deleteCustomCourse,
} from "@/modules/language-learning/course-backup";
import {
  exportLanguageHistory,
  parseLanguageHistoryBackup,
  mergeLanguageHistory,
} from "@/modules/language-learning/history-backup";
import {
  PALACE_KEY,
  savePalace,
  savePalaceRecord,
  loadPalaces,
  exportPalaces,
  parsePalaceBackup,
  mergePalaces,
  deletePalace,
} from "@/modules/memory-palace/palace";
import { createLearnerLanguageStore, createLearnerPalaceStore } from "./learning-stores";
const a = "11111111-1111-4111-8111-111111111111";
const b = "22222222-2222-4222-8222-222222222222";
const registry = changeProfile(
  changeProfile(readProfileRegistry(null), 0, { type: "create", id: a, name: "甲" }),
  1,
  { type: "create", id: b, name: "乙" },
);
beforeEach(() => localStorage.clear());

it("isolates language courses, history, exports and explicit restores", () => {
  localStorage.setItem(LANGUAGE_STORAGE_KEY, "legacy-history");
  localStorage.setItem(CUSTOM_LESSONS_KEY, "legacy-courses");
  const one = createLearnerLanguageStore(localStorage, { registry, id: a });
  const two = createLearnerLanguageStore(localStorage, { registry, id: b });
  importLanguageCourse(one, a, {
    kind: "language",
    title: "问候",
    items: [
      {
        expression: "Hello",
        meaning: "你好",
        example: "Hello!",
        practiceQuestion: "说你好",
        answer: "Hello",
      },
    ],
  });
  saveLanguageRecord(one, {
    id: b,
    lessonId: `ai-${a}`,
    lessonTitle: "问候",
    completedAt: "2026-10-03T00:00:00Z",
    seconds: 10,
    attempts: [{ itemIndex: 0, answer: "hello", correct: true }],
  });
  expect(loadCustomLessons(two)).toHaveLength(0);
  expect(loadLanguageHistory(two).records).toHaveLength(0);
  mergeCourseBackup(two, parseCourseBackup(exportCourseBackup(loadCustomLessons(one))));
  mergeLanguageHistory(two, parseLanguageHistoryBackup(exportLanguageHistory(one)));
  expect(loadLanguageHistory(two).records).toHaveLength(1);
  deleteCustomCourse(two, loadCustomLessons(two)[0]!);
  expect(loadCustomLessons(one)).toHaveLength(1);
  expect(loadLanguageHistory(two).records).toHaveLength(1);
  expect(localStorage.getItem(LANGUAGE_STORAGE_KEY)).toBe("legacy-history");
  expect(localStorage.getItem(CUSTOM_LESSONS_KEY)).toBe("legacy-courses");
});

it("isolates palace routes, records and backup merges without cross-profile deletion", () => {
  localStorage.setItem(PALACE_KEY, "legacy");
  const one = createLearnerPalaceStore(localStorage, { registry, id: a });
  const two = createLearnerPalaceStore(localStorage, { registry, id: b });
  savePalace(one, {
    id: a,
    revision: 0,
    title: "房间",
    places: [
      { name: "门", content: "苹果", association: "" },
      { name: "窗", content: "书", association: "" },
    ],
  });
  savePalaceRecord(one, {
    id: b,
    palaceId: a,
    title: "房间",
    completedAt: "2026-10-03T00:00:00Z",
    seconds: 10,
    recalled: [true, false],
  });
  expect(loadPalaces(two).palaces).toHaveLength(0);
  expect(loadPalaces(two).records).toHaveLength(0);
  const restored = mergePalaces(two, parsePalaceBackup(exportPalaces(loadPalaces(one))));
  deletePalace(two, restored.palaces[0]!);
  expect(loadPalaces(one).palaces).toHaveLength(1);
  expect(loadPalaces(two).records).toHaveLength(1);
  expect(localStorage.getItem(PALACE_KEY)).toBe("legacy");
});

it("rejects unrelated keys, unknown and archived learners", () => {
  const language = createLearnerLanguageStore(localStorage, { registry, id: a });
  expect(() => language.getItem(PALACE_KEY)).toThrow();
  expect(() => language.setItem("unrelated", "x")).toThrow();
  const archived = changeProfile(registry, 2, { type: "archive", id: a });
  for (const create of [createLearnerLanguageStore, createLearnerPalaceStore]) {
    expect(() => create(localStorage, { registry, id: "" })).toThrow();
    expect(() => create(localStorage, { registry: archived, id: a })).toThrow();
  }
  expect(localStorage.length).toBe(0);
});

it("preserves corrupted scoped data and does not fall back to shared storage", () => {
  const language = createLearnerLanguageStore(localStorage, { registry, id: a });
  const palace = createLearnerPalaceStore(localStorage, { registry, id: a });
  language.setItem(LANGUAGE_STORAGE_KEY, "broken");
  language.setItem(CUSTOM_LESSONS_KEY, "broken");
  palace.setItem(PALACE_KEY, "broken");
  expect(() => mergeLanguageHistory(language, [])).toThrow();
  expect(() => mergeCourseBackup(language, [])).toThrow();
  expect(() => loadPalaces(palace)).toThrow();
  expect(language.getItem(LANGUAGE_STORAGE_KEY)).toBe("broken");
  expect(language.getItem(CUSTOM_LESSONS_KEY)).toBe("broken");
  expect(palace.getItem(PALACE_KEY)).toBe("broken");
  expect(localStorage.getItem(PALACE_KEY)).toBeNull();
});
