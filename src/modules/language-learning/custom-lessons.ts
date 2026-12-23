// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";
import { generatedContentSchema } from "@/modules/ai-learning/contracts";

export const customLessonSchema = z
  .object({
    id: z.string().regex(/^ai-[0-9a-f-]{36}$/),
    title: z.string().trim().min(1).max(80),
    items: z
      .array(
        z
          .object({
            expression: z.string().trim().min(1).max(300),
            meaning: z.string().trim().min(1).max(500),
            example: z.string().trim().min(1).max(500),
            prompt: z.string().trim().min(1).max(500),
            answers: z.array(z.string().trim().min(1).max(200)).min(1).max(5),
          })
          .strict(),
      )
      .min(1)
      .max(10),
  })
  .strict();
export type CustomLesson = z.infer<typeof customLessonSchema>;
export const CUSTOM_LESSONS_KEY = "focuslab.language-courses.v1";
export const customLessonsEnvelopeSchema = z
  .object({ schemaVersion: z.literal(1), lessons: z.array(customLessonSchema).max(100) })
  .strict()
  .refine((data) => new Set(data.lessons.map((l) => l.id)).size === data.lessons.length);
type StoragePort = Pick<Storage, "getItem" | "setItem">;
function parse(raw: string | null) {
  return raw === null
    ? { schemaVersion: 1 as const, lessons: [] as CustomLesson[] }
    : customLessonsEnvelopeSchema.parse(JSON.parse(raw));
}
export function loadCustomLessons(storage: StoragePort): CustomLesson[] {
  return parse(storage.getItem(CUSTOM_LESSONS_KEY)).lessons;
}
export function importLanguageCourse(
  storage: StoragePort,
  responseId: string,
  input: unknown,
): CustomLesson {
  const id = z.uuid().parse(responseId);
  const content = generatedContentSchema.parse(input);
  if (content.kind !== "language") throw new Error("内容不是语言课程");
  const lesson = customLessonSchema.parse({
    id: `ai-${id}`,
    title: content.title,
    items: content.items.map((item) => ({
      expression: item.expression,
      meaning: item.meaning,
      example: item.example,
      prompt: item.practiceQuestion,
      answers: [item.answer],
    })),
  });
  const raw = storage.getItem(CUSTOM_LESSONS_KEY);
  const current = parse(raw);
  const existing = current.lessons.find((l) => l.id === lesson.id);
  if (existing) {
    if (JSON.stringify(existing) !== JSON.stringify(lesson))
      throw new Error("同编号课程已有不同内容，请编辑副本后创建新课程");
    return existing;
  }
  const next = customLessonsEnvelopeSchema.parse({ ...current, lessons: [...current.lessons, lesson] });
  if (storage.getItem(CUSTOM_LESSONS_KEY) !== raw)
    throw new Error("课程在另一页面发生变化，请重试");
  storage.setItem(CUSTOM_LESSONS_KEY, JSON.stringify(next));
  return lesson;
}
