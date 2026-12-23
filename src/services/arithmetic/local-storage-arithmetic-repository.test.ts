// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { beforeEach, describe, expect, it } from "vitest";

import { DEFAULT_ARITHMETIC_SETTINGS } from "@/modules/arithmetic";

import {
  ARITHMETIC_REPOSITORY_STORAGE_KEY,
  LocalStorageArithmeticRepository,
} from "./local-storage-arithmetic-repository";

const question = {
  id: "question-1",
  operation: "add" as const,
  left: 2,
  right: 3,
  answer: { value: 5, remainder: null },
  prompt: "2 + 3 = ?",
  hint: "向前数",
  difficulty: 2,
};

const record = {
  id: "record-1",
  startedAt: "2026-07-16T01:00:00.000Z",
  completedAt: "2026-07-16T01:00:05.000Z",
  settings: DEFAULT_ARITHMETIC_SETTINGS,
  attempts: [
    {
      question,
      submittedAnswer: { value: 4, remainder: null },
      correct: false,
      durationMs: 5_000,
      answeredAt: "2026-07-16T01:00:05.000Z",
      retry: false,
    },
  ],
  completedBy: "questions-complete" as const,
  finalDifficulty: 2,
};

describe("LocalStorageArithmeticRepository", () => {
  beforeEach(() => localStorage.clear());

  it("validates and saves settings without removing records", async () => {
    const repository = new LocalStorageArithmeticRepository({ storage: localStorage });
    await repository.saveRecord(record);
    const snapshot = await repository.saveSettings({
      ...DEFAULT_ARITHMETIC_SETTINGS,
      operation: "multiply",
      questionCount: 20,
    });
    expect(snapshot.settings.operation).toBe("multiply");
    expect(snapshot.records).toHaveLength(1);
    await expect(
      repository.saveSettings({ ...DEFAULT_ARITHMETIC_SETTINGS, questionCount: 0 }),
    ).rejects.toThrow();
  });

  it("keeps wrong attempts inside historical session records", async () => {
    const repository = new LocalStorageArithmeticRepository({ storage: localStorage });
    const snapshot = await repository.saveRecord(record);
    expect(snapshot.records[0]?.attempts[0]?.correct).toBe(false);
    expect(snapshot.records[0]?.attempts[0]?.question.prompt).toBe("2 + 3 = ?");
  });

  it.each(["not-json", '{"schemaVersion":999,"records":[]}', "null", ""])(
    "preserves invalid or unsupported storage and refuses writes: %s",
    async (raw) => {
      localStorage.setItem(ARITHMETIC_REPOSITORY_STORAGE_KEY, raw);
      localStorage.setItem("unrelated", "keep");
      const repository = new LocalStorageArithmeticRepository({ storage: localStorage });
      await expect(repository.load()).rejects.toThrow("已停止读写");
      await expect(repository.saveSettings(DEFAULT_ARITHMETIC_SETTINGS)).rejects.toThrow();
      await expect(repository.saveRecord(record)).rejects.toThrow();
      expect(localStorage.getItem(ARITHMETIC_REPOSITORY_STORAGE_KEY)).toBe(raw);
      expect(localStorage.getItem("unrelated")).toBe("keep");
    },
  );

  it("does not overwrite data corrupted after a successful load", async () => {
    const repository = new LocalStorageArithmeticRepository({ storage: localStorage });
    await repository.saveRecord(record);
    await repository.load();
    localStorage.setItem(ARITHMETIC_REPOSITORY_STORAGE_KEY, "broken-private-record");
    await expect(repository.saveRecord(record)).rejects.toThrow("保留原始数据");
    expect(localStorage.getItem(ARITHMETIC_REPOSITORY_STORAGE_KEY)).toBe("broken-private-record");
  });

  it("updates the same session, preserves notes and rejects oversized notes", async () => {
    const repository = new LocalStorageArithmeticRepository({ storage: localStorage });
    await repository.saveRecord(record);
    const updated = {
      ...record,
      attempts: record.attempts.map((attempt) => ({ ...attempt, note: "500\n再加125" })),
    };
    await repository.saveRecord(updated);
    const loaded = await repository.load();
    expect(loaded.records).toHaveLength(1);
    expect(loaded.records[0]?.attempts[0]?.note).toBe("500\n再加125");
    await expect(
      repository.saveRecord({
        ...record,
        attempts: record.attempts.map((attempt) => ({ ...attempt, note: "x".repeat(2001) })),
      }),
    ).rejects.toThrow();
    expect((await repository.load()).records).toEqual(loaded.records);
  });
});
