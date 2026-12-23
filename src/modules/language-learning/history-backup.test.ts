// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";
import { LANGUAGE_STORAGE_KEY, type LanguageRecord } from "./learning";
import {
  exportLanguageHistory,
  parseLanguageHistoryBackup,
  mergeLanguageHistory,
  previewLanguageHistory,
} from "./history-backup";
const record: LanguageRecord = {
  id: "ca16b36a-5320-443d-a0a0-c655020a5639",
  lessonId: "greetings",
  lessonTitle: "问候",
  completedAt: "2026-10-01T00:00:00Z",
  seconds: 30,
  attempts: [{ itemIndex: 0, answer: "hello", correct: true }],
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
describe("language history backup", () => {
  it("round-trips answers and merges once without overwriting local same-id results", () => {
    const store = storage();
    mergeLanguageHistory(store, [record]);
    const backup = parseLanguageHistoryBackup(exportLanguageHistory(store));
    expect(backup[0]?.attempts[0]?.answer).toBe("hello");
    expect(mergeLanguageHistory(store, [{ ...record, seconds: 999 }])).toMatchObject({
      added: 0,
      skipped: 1,
    });
    expect(JSON.parse(store.getItem(LANGUAGE_STORAGE_KEY)!).records[0].seconds).toBe(30);
    const restored = storage();
    expect(mergeLanguageHistory(restored, backup).added).toBe(1);
  });
  it("rejects duplicate ids, unsupported versions and capacity overflow", () => {
    expect(() =>
      parseLanguageHistoryBackup(
        JSON.stringify({ format: "focuslab-language-history", version: 99, records: [] }),
      ),
    ).toThrow();
    expect(() => previewLanguageHistory([], [record, record])).toThrow();
    const records = Array.from({ length: 1000 }, (_, i) => ({
      ...record,
      id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
    }));
    expect(() => previewLanguageHistory(records, [record])).toThrow();
  });
  it("keeps damaged and future local data untouched", () => {
    for (const raw of ["broken", '{"schemaVersion":99,"records":[]}']) {
      const store = storage();
      store.setItem(LANGUAGE_STORAGE_KEY, raw);
      expect(() => mergeLanguageHistory(store, [record])).toThrow();
      expect(store.getItem(LANGUAGE_STORAGE_KEY)).toBe(raw);
    }
  });
  it("rejects a concurrent update and surfaces write failures", () => {
    let reads = 0;
    const writes: string[] = [];
    expect(() =>
      mergeLanguageHistory(
        {
          getItem: () => (++reads < 3 ? null : "changed"),
          setItem: (_, value) => writes.push(value),
        },
        [record],
      ),
    ).toThrow();
    expect(writes).toHaveLength(0);
    expect(() =>
      mergeLanguageHistory(
        {
          getItem: () => null,
          setItem: () => {
            throw new Error("quota");
          },
        },
        [record],
      ),
    ).toThrow("quota");
  });
});
