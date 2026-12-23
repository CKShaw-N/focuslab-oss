// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";
import {
  CUSTOM_LESSONS_KEY,
  customLessonSchema,
  customLessonsEnvelopeSchema,
  loadCustomLessons,
  type CustomLesson,
} from "./custom-lessons";
export const MAX_COURSE_BACKUP_BYTES = 8 * 1024 * 1024;
const backupSchema = z
  .object({
    format: z.literal("focuslab-language-courses"),
    version: z.literal(1),
    exportedAt: z.iso.datetime(),
    lessons: z.array(customLessonSchema).max(100),
  })
  .strict();
type StoragePort = Pick<Storage, "getItem" | "setItem">;
function validated(lessons: unknown): CustomLesson[] {
  return customLessonsEnvelopeSchema.parse({ schemaVersion: 1, lessons }).lessons;
}
export function parseCourseBackup(raw: string): CustomLesson[] {
  if (new TextEncoder().encode(raw).byteLength > MAX_COURSE_BACKUP_BYTES)
    throw new Error("备份超过 8MB");
  return validated(backupSchema.parse(JSON.parse(raw)).lessons);
}
export function exportCourseBackup(lessons: CustomLesson[]): string {
  const raw = JSON.stringify(
    {
      format: "focuslab-language-courses",
      version: 1,
      exportedAt: new Date().toISOString(),
      lessons: validated(lessons),
    },
    null,
    2,
  );
  if (new TextEncoder().encode(raw).byteLength > MAX_COURSE_BACKUP_BYTES)
    throw new Error("备份超过 8MB");
  return raw;
}
export function previewCourseMerge(current: CustomLesson[], incoming: CustomLesson[]) {
  validated(current);
  validated(incoming);
  const ids = new Set(current.map((l) => l.id));
  const added = incoming.filter((l) => !ids.has(l.id));
  const lessons = validated([...current, ...added]);
  return { lessons, added: added.length, skipped: incoming.length - added.length };
}
export function mergeCourseBackup(storage: StoragePort, incoming: CustomLesson[]) {
  const raw = storage.getItem(CUSTOM_LESSONS_KEY);
  const current = loadCustomLessons(storage);
  const result = previewCourseMerge(current, incoming);
  if (storage.getItem(CUSTOM_LESSONS_KEY) !== raw)
    throw new Error("课程已在另一页面改变，请重新预览");
  if (result.added)
    storage.setItem(
      CUSTOM_LESSONS_KEY,
      JSON.stringify({ schemaVersion: 1, lessons: result.lessons }),
    );
  return result;
}
export function deleteCustomCourse(storage: StoragePort, expected: CustomLesson) {
  const candidate = customLessonSchema.parse(expected);
  const raw = storage.getItem(CUSTOM_LESSONS_KEY);
  const current = loadCustomLessons(storage);
  const stored = current.find((l) => l.id === candidate.id);
  if (!stored || JSON.stringify(stored) !== JSON.stringify(candidate))
    throw new Error("课程已变更，请刷新后重新确认");
  const remaining = current.filter((l) => l.id !== candidate.id);
  if (storage.getItem(CUSTOM_LESSONS_KEY) !== raw) throw new Error("课程已变更，未删除");
  storage.setItem(CUSTOM_LESSONS_KEY, JSON.stringify({ schemaVersion: 1, lessons: remaining }));
  return remaining;
}
