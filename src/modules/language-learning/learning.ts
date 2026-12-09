import { z } from "zod";

export const lessons = [
  {
    id: "greetings",
    title: "日常问候",
    items: [
      {
        expression: "Hello",
        meaning: "你好",
        example: "Hello, Anna!",
        prompt: "用英语说：你好",
        answers: ["hello", "hi"],
      },
      {
        expression: "Thank you",
        meaning: "谢谢你",
        example: "Thank you for your help.",
        prompt: "用英语说：谢谢你",
        answers: ["thank you", "thanks"],
      },
      {
        expression: "Good morning",
        meaning: "早上好",
        example: "Good morning, everyone!",
        prompt: "用英语说：早上好",
        answers: ["good morning"],
      },
    ],
  },
  {
    id: "daily",
    title: "生活词汇",
    items: [
      {
        expression: "Book",
        meaning: "书",
        example: "This is my book.",
        prompt: "写出“书”的英语单词",
        answers: ["book", "a book"],
      },
      {
        expression: "Water",
        meaning: "水",
        example: "I drink water every day.",
        prompt: "写出“水”的英语单词",
        answers: ["water"],
      },
      {
        expression: "School",
        meaning: "学校",
        example: "I go to school.",
        prompt: "写出“学校”的英语单词",
        answers: ["school"],
      },
    ],
  },
] as const;

export function normalizeAnswer(value: string): string {
  return value
    .normalize("NFKC")
    .trim()
    .toLowerCase()
    .replace(/[.!?。！？]+$/u, "")
    .trim()
    .replace(/\s+/g, " ");
}

export function answerMatches(value: string, accepted: readonly string[]): boolean {
  return accepted.some((answer) => normalizeAnswer(answer) === normalizeAnswer(value));
}

const recordSchema = z
  .object({
    id: z.uuid(),
    lessonId: z.union([z.enum(["greetings", "daily"]), z.string().regex(/^ai-[0-9a-f-]{36}$/)]),
    lessonTitle: z.string().max(80).optional(),
    completedAt: z.iso.datetime(),
    seconds: z.number().int().min(0).max(86400),
    attempts: z
      .array(
        z
          .object({
            itemIndex: z.number().int().min(0).max(9),
            answer: z.string().max(200),
            correct: z.boolean(),
          })
          .strict(),
      )
      .min(1)
      .max(10),
  })
  .strict();
export type LanguageRecord = z.infer<typeof recordSchema>;
export const languageHistorySchema = z
  .object({ schemaVersion: z.literal(1), records: z.array(recordSchema).max(1000) })
  .strict();
export const LANGUAGE_STORAGE_KEY = "focuslab.language-learning.v1";
type StoragePort = Pick<Storage, "getItem" | "setItem">;

export function loadLanguageHistory(storage: StoragePort) {
  const raw = storage.getItem(LANGUAGE_STORAGE_KEY);
  return raw === null
    ? { schemaVersion: 1 as const, records: [] as LanguageRecord[] }
    : languageHistorySchema.parse(JSON.parse(raw));
}

export function saveLanguageRecord(storage: StoragePort, record: LanguageRecord) {
  const value = recordSchema.parse(record);
  const original = storage.getItem(LANGUAGE_STORAGE_KEY);
  const history =
    original === null
      ? { schemaVersion: 1 as const, records: [] as LanguageRecord[] }
      : languageHistorySchema.parse(JSON.parse(original));
  const existing = history.records.find((entry) => entry.id === value.id);
  if (existing) {
    if (JSON.stringify(existing) !== JSON.stringify(value))
      throw new Error("记录冲突，未覆盖原数据");
    return history;
  }
  const next = languageHistorySchema.parse({ ...history, records: [...history.records, value] });
  if (storage.getItem(LANGUAGE_STORAGE_KEY) !== original)
    throw new Error("记录已在另一页面改变，请重试");
  storage.setItem(LANGUAGE_STORAGE_KEY, JSON.stringify(next));
  return next;
}
