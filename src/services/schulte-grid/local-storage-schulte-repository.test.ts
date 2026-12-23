// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  changeProfile,
  learnerStorageKey,
  readProfileRegistry,
} from "@/modules/learner-profiles/profiles";

import {
  SCHULTE_REPOSITORY_SCHEMA_VERSION,
  SCHULTE_TRAINING_MODE,
  SCHULTE_TRAINING_MODES,
  type SchulteTrainingRecord,
} from "@/modules/schulte-grid";

import {
  LocalStorageSchulteRepository,
  SCHULTE_REPOSITORY_STORAGE_KEY,
} from "./local-storage-schulte-repository";

const legacyCompletedRecord = {
  id: "record-1",
  moduleId: "schulte-grid",
  mode: SCHULTE_TRAINING_MODE,
  gridSize: 3,
  gridOrder: [9, 1, 8, 2, 7, 3, 6, 4, 5],
  startedAt: "2026-07-16T00:00:00.000Z",
  completedAt: "2026-07-16T00:00:09.000Z",
  durationMs: 9000,
  errors: 1,
  correctClicks: 9,
  accuracy: 90,
  averageClickMs: 1000,
  slowestClickMs: 1500,
  clickIntervalsMs: [500, 700, 800, 900, 1000, 1100, 1200, 1300, 1500],
} as const;

const completedRecord: SchulteTrainingRecord = {
  ...legacyCompletedRecord,
  targetSequence: [1, 2, 3, 4, 5, 6, 7, 8, 9],
  errorTargetIndexes: [1],
  interruptionCount: 0,
  analysis: {
    clickIntervalsMs: legacyCompletedRecord.clickIntervalsMs,
    firstHalfAverageMs: 780,
    secondHalfAverageMs: 1275,
    fatigueChangePercent: 63.46,
    fatigueTrend: "slower",
    errorPositions: [{ targetIndex: 1, targetLabel: "数字 2", errors: 1 }],
    interruptionCount: 0,
  },
};

describe("LocalStorageSchulteRepository", () => {
  beforeEach(() => localStorage.clear());

  function learners() {
    const a = "11111111-1111-4111-8111-111111111111";
    const b = "22222222-2222-4222-8222-222222222222";
    const first = changeProfile(readProfileRegistry(null), 0, {
      type: "create",
      id: a,
      name: "甲",
    });
    const registry = changeProfile(first, 1, { type: "create", id: b, name: "乙" });
    return {
      a,
      b,
      registry,
      one: new LocalStorageSchulteRepository({
        storage: localStorage,
        learner: { registry, id: a },
      }),
      two: new LocalStorageSchulteRepository({
        storage: localStorage,
        learner: { registry, id: b },
      }),
    };
  }

  it("isolates learner records and settings without claiming shared data", async () => {
    const legacy = new LocalStorageSchulteRepository({ storage: localStorage });
    await legacy.saveRecord(completedRecord);
    const before = await legacy.readRawBackup();
    const { one, two } = learners();
    expect((await one.load()).records).toHaveLength(0);
    expect((await two.load()).records).toHaveLength(0);
    await one.saveRecord({ ...completedRecord, id: "learner-a" });
    await one.saveSettings({ enabledSizes: [3], enabledModes: [SCHULTE_TRAINING_MODE] });
    expect((await two.load()).records).toHaveLength(0);
    expect((await two.load()).settings.enabledSizes.length).toBeGreaterThan(1);
    expect((await one.load()).records[0]?.id).toBe("learner-a");
    expect(await legacy.readRawBackup()).toBe(before);
  });

  it("scopes raw backup, recovery and pre-recovery safety copies to the learner", async () => {
    const { a, registry, one, two } = learners();
    await one.saveRecord(completedRecord);
    await two.load();
    const untouched = await two.readRawBackup();
    const valid = await one.readRawBackup();
    const key = learnerStorageKey(registry, a, "schulte-grid");
    localStorage.setItem(key, "broken");
    await expect(one.load()).rejects.toThrow();
    await expect(one.saveRecord(completedRecord)).rejects.toThrow();
    expect(localStorage.getItem(key)).toBe("broken");
    const safety = await one.restoreBackup(valid, "broken");
    expect(safety.startsWith(`${key}.before-restore.`)).toBe(true);
    expect(localStorage.getItem(safety)).toBe("broken");
    expect(await two.readRawBackup()).toBe(untouched);
    expect(localStorage.getItem(SCHULTE_REPOSITORY_STORAGE_KEY)).toBeNull();
  });

  it("rejects unknown or archived learner scope instead of falling back", () => {
    const { a, registry } = learners();
    const archived = changeProfile(registry, 2, { type: "archive", id: a });
    for (const learner of [
      { registry, id: "" },
      { registry: archived, id: a },
    ]) {
      expect(() => new LocalStorageSchulteRepository({ storage: localStorage, learner })).toThrow();
    }
    expect(localStorage.length).toBe(0);
  });

  it("validates recovery, detects changes, and preserves the previous raw data", async () => {
    const repository = new LocalStorageSchulteRepository({ storage: localStorage });
    await repository.saveRecord(completedRecord);
    const valid = localStorage.getItem(SCHULTE_REPOSITORY_STORAGE_KEY)!;
    localStorage.setItem(SCHULTE_REPOSITORY_STORAGE_KEY, "broken");
    await expect(repository.restoreBackup("{}", "broken")).rejects.toThrow("未恢复");
    await expect(repository.restoreBackup(valid, "stale")).rejects.toThrow("变化");
    expect(localStorage.getItem(SCHULTE_REPOSITORY_STORAGE_KEY)).toBe("broken");
    const key = await repository.restoreBackup(valid, "broken");
    expect(localStorage.getItem(key)).toBe("broken");
    expect((await repository.load()).records[0]!.id).toBe(completedRecord.id);
  });

  it("does not replace existing data if pre-recovery backup fails", async () => {
    const repository = new LocalStorageSchulteRepository({ storage: localStorage });
    await repository.load();
    const valid = localStorage.getItem(SCHULTE_REPOSITORY_STORAGE_KEY)!;
    const setItem = vi.fn(() => {
      throw new Error("quota");
    });
    const storage = { getItem: () => "broken", setItem } as unknown as Storage;
    await expect(
      new LocalStorageSchulteRepository({ storage }).restoreBackup(valid, "broken"),
    ).rejects.toThrow("quota");
    expect(setItem).toHaveBeenCalledTimes(1);
    expect(setItem).toHaveBeenCalledWith(expect.stringContaining(".before-restore."), "broken");
  });

  it("exports only the exact Schulte value without parsing, seeding or writing", async () => {
    const repository = new LocalStorageSchulteRepository({ storage: localStorage });
    await expect(repository.readRawBackup()).rejects.toThrow("没有");
    expect(localStorage.getItem(SCHULTE_REPOSITORY_STORAGE_KEY)).toBeNull();
    const raw = "{broken\n原文\ud800";
    localStorage.setItem(SCHULTE_REPOSITORY_STORAGE_KEY, raw);
    localStorage.setItem("unrelated-private-key", "not-for-export");
    expect(await repository.readRawBackup()).toBe(raw);
    expect(localStorage.getItem(SCHULTE_REPOSITORY_STORAGE_KEY)).toBe(raw);
  });

  it("reports denied raw reads without attempting a write", async () => {
    const setItem = vi.fn();
    const storage = {
      getItem: () => {
        throw new Error("denied");
      },
      setItem,
    } as unknown as Storage;
    await expect(new LocalStorageSchulteRepository({ storage }).readRawBackup()).rejects.toThrow(
      "拒绝读取",
    );
    expect(setItem).not.toHaveBeenCalled();
  });

  it("persists enabled grid sizes", async () => {
    const repository = new LocalStorageSchulteRepository({ storage: localStorage });
    await repository.saveSettings({
      enabledSizes: [3, 5],
      enabledModes: [SCHULTE_TRAINING_MODE],
    });

    const refreshed = new LocalStorageSchulteRepository({ storage: localStorage });
    expect((await refreshed.load()).settings).toEqual({
      enabledSizes: [3, 5],
      enabledModes: [SCHULTE_TRAINING_MODE],
    });
  });

  it("rejects disabling every grid size", async () => {
    const repository = new LocalStorageSchulteRepository({ storage: localStorage });
    await expect(
      repository.saveSettings({ enabledSizes: [], enabledModes: [SCHULTE_TRAINING_MODE] }),
    ).rejects.toThrow();
    await expect(
      repository.saveSettings({ enabledSizes: [3], enabledModes: [] }),
    ).rejects.toThrow();
  });

  it("saves a completed record without deleting prior history", async () => {
    const repository = new LocalStorageSchulteRepository({ storage: localStorage });
    await repository.saveRecord(completedRecord);
    await repository.saveRecord({ ...completedRecord, id: "record-2" });

    expect((await repository.load()).records.map((record) => record.id)).toEqual([
      "record-2",
      "record-1",
    ]);
  });

  it("migrates phase 5 settings while preserving every historical record", async () => {
    localStorage.setItem(
      SCHULTE_REPOSITORY_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: 1,
        settings: { enabledSizes: [3, 5] },
        records: [legacyCompletedRecord],
      }),
    );
    const repository = new LocalStorageSchulteRepository({ storage: localStorage });

    const snapshot = await repository.load();
    expect(snapshot.recoveredFromInvalidStorage).toBe(false);
    expect(snapshot.settings.enabledSizes).toEqual([3, 5, 8, 10, 15]);
    expect(snapshot.settings.enabledModes).toEqual(SCHULTE_TRAINING_MODES);
    expect(snapshot.records).toHaveLength(1);
    expect(snapshot.records[0]?.id).toBe(completedRecord.id);
    expect(JSON.parse(localStorage.getItem(SCHULTE_REPOSITORY_STORAGE_KEY) ?? "{}")).toMatchObject({
      schemaVersion: SCHULTE_REPOSITORY_SCHEMA_VERSION,
    });
  });

  it("migrates phase 6 records with analysis defaults and preserves history", async () => {
    localStorage.setItem(
      SCHULTE_REPOSITORY_STORAGE_KEY,
      JSON.stringify({
        schemaVersion: 2,
        settings: { enabledSizes: [3, 15] },
        records: [legacyCompletedRecord],
      }),
    );
    const repository = new LocalStorageSchulteRepository({ storage: localStorage });

    const snapshot = await repository.load();
    expect(snapshot.recoveredFromInvalidStorage).toBe(false);
    expect(snapshot.settings.enabledModes).toEqual(SCHULTE_TRAINING_MODES);
    expect(snapshot.records[0]).toMatchObject({
      id: "record-1",
      mode: "standard-sequence",
      targetSequence: [1, 2, 3, 4, 5, 6, 7, 8, 9],
      errorTargetIndexes: [],
      interruptionCount: 0,
      analysis: { interruptionCount: 0, errorPositions: [] },
    });
  });

  it.each([
    "{bad",
    JSON.stringify({ schemaVersion: 3, settings: {} }),
    JSON.stringify({ schemaVersion: 99, records: ["future-data"] }),
  ])("preserves invalid or future data and blocks every write: %s", async (raw) => {
    localStorage.setItem(SCHULTE_REPOSITORY_STORAGE_KEY, raw);
    const repository = new LocalStorageSchulteRepository({ storage: localStorage });
    await expect(repository.load()).rejects.toThrow("原始数据已保留");
    await expect(
      repository.saveSettings({ enabledSizes: [3], enabledModes: [SCHULTE_TRAINING_MODE] }),
    ).rejects.toThrow("原始数据已保留");
    await expect(repository.saveRecord(completedRecord)).rejects.toThrow("原始数据已保留");
    expect(localStorage.getItem(SCHULTE_REPOSITORY_STORAGE_KEY)).toBe(raw);
  });

  it("never seeds defaults after a failed migration write", async () => {
    const raw = JSON.stringify({
      schemaVersion: 2,
      settings: { enabledSizes: [3] },
      records: [legacyCompletedRecord],
    });
    localStorage.setItem(SCHULTE_REPOSITORY_STORAGE_KEY, raw);
    const setItem = vi.fn(() => {
      throw new DOMException("Full", "QuotaExceededError");
    });
    const storage = {
      getItem: (key: string) => localStorage.getItem(key),
      setItem,
    } as unknown as Storage;
    await expect(new LocalStorageSchulteRepository({ storage }).load()).rejects.toThrow(
      "原始数据已保留",
    );
    expect(setItem).toHaveBeenCalledTimes(1);
    expect(localStorage.getItem(SCHULTE_REPOSITORY_STORAGE_KEY)).toBe(raw);
  });

  it("rereads storage before a save instead of replacing corruption with cached data", async () => {
    const repository = new LocalStorageSchulteRepository({ storage: localStorage });
    await repository.load();
    localStorage.setItem(SCHULTE_REPOSITORY_STORAGE_KEY, "corrupt-after-load");
    await expect(repository.saveRecord(completedRecord)).rejects.toThrow("原始数据已保留");
    expect(localStorage.getItem(SCHULTE_REPOSITORY_STORAGE_KEY)).toBe("corrupt-after-load");
  });
});
