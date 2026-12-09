import { describe, expect, it } from "vitest";
import {
  answerMatches,
  LANGUAGE_STORAGE_KEY,
  loadLanguageHistory,
  saveLanguageRecord,
  type LanguageRecord,
} from "./learning";

function store() {
  const values = new Map<string, string>();
  return {
    getItem: (key: string) => values.get(key) ?? null,
    setItem: (key: string, value: string) => {
      values.set(key, value);
    },
  };
}
const record: LanguageRecord = {
  id: "f93c40f2-f334-43b8-a2bd-7c3fce8489c0",
  lessonId: "greetings",
  completedAt: "2026-09-29T00:00:00.000Z",
  seconds: 12,
  attempts: [{ itemIndex: 0, answer: "Hello", correct: true }],
};
describe("language learning", () => {
  it("accepts casing, full-width letters, whitespace and terminal punctuation", () => {
    expect(answerMatches(" ＴＨＡＮＫ   ＹＯＵ！ ", ["thank you"])).toBe(true);
    expect(answerMatches("", ["hello"])).toBe(false);
    expect(answerMatches("help", ["hello"])).toBe(false);
  });
  it("persists and deduplicates the same result", () => {
    const storage = store();
    saveLanguageRecord(storage, record);
    saveLanguageRecord(storage, record);
    expect(loadLanguageHistory(storage).records).toEqual([record]);
  });
  it("refuses corrupted data without overwriting it", () => {
    const storage = store();
    storage.setItem(LANGUAGE_STORAGE_KEY, "{broken");
    expect(() => saveLanguageRecord(storage, record)).toThrow();
    expect(storage.getItem(LANGUAGE_STORAGE_KEY)).toBe("{broken");
  });
  it("preserves future schema versions", () => {
    const storage = store();
    const raw = '{"schemaVersion":99,"records":[]}';
    storage.setItem(LANGUAGE_STORAGE_KEY, raw);
    expect(() => saveLanguageRecord(storage, record)).toThrow();
    expect(storage.getItem(LANGUAGE_STORAGE_KEY)).toBe(raw);
  });
  it("refuses conflicting id reuse", () => {
    const storage = store();
    saveLanguageRecord(storage, record);
    expect(() => saveLanguageRecord(storage, { ...record, seconds: 99 })).toThrow();
    expect(loadLanguageHistory(storage).records[0]?.seconds).toBe(12);
  });
  it("surfaces storage failures for retry", () => {
    expect(() =>
      saveLanguageRecord(
        {
          getItem: () => null,
          setItem: () => {
            throw new Error("quota");
          },
        },
        record,
      ),
    ).toThrow("quota");
  });
});
