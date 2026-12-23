// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";
import { parseSchulteRecovery } from "./schulte-recovery";
import { learnerStorageKey, type ProfileRegistry } from "@/modules/learner-profiles/profiles";

import {
  DEFAULT_SCHULTE_SETTINGS,
  SCHULTE_GRID_SIZES,
  SCHULTE_LARGE_GRID_SIZES,
  SCHULTE_REPOSITORY_SCHEMA_VERSION,
  SCHULTE_TRAINING_MODE,
  SCHULTE_TRAINING_MODES,
  calculateAverage,
  schulteGridSizeSchema,
  schulteRepositoryEnvelopeSchema,
  schulteSettingsSchema,
  schulteTrainingRecordSchema,
  type SchulteRepository,
  type SchulteRepositoryEnvelope,
  type SchulteRepositorySnapshot,
} from "@/modules/schulte-grid";

export const SCHULTE_REPOSITORY_STORAGE_KEY = "focuslab.schulte-grid.v1";

const MAX_TRAINING_RECORDS = 500;
const LEGACY_SCHEMA_VERSION = 1 as const;
const LARGE_GRID_SCHEMA_VERSION = 2 as const;

const legacySchulteSizeSchema = z.union([z.literal(3), z.literal(4), z.literal(5), z.literal(6)]);
const legacyTrainingRecordSchema = z
  .object({
    id: z.string().trim().min(1).max(128),
    moduleId: z.literal("schulte-grid"),
    mode: z.literal(SCHULTE_TRAINING_MODE),
    gridSize: schulteGridSizeSchema,
    gridOrder: z.array(z.number().int().positive()).max(225),
    startedAt: z.iso.datetime(),
    completedAt: z.iso.datetime(),
    durationMs: z.number().int().nonnegative(),
    errors: z.number().int().nonnegative(),
    correctClicks: z.number().int().positive().max(225),
    accuracy: z.number().min(0).max(100),
    averageClickMs: z.number().int().nonnegative(),
    slowestClickMs: z.number().int().nonnegative(),
    clickIntervalsMs: z.array(z.number().int().nonnegative()).max(225),
  })
  .strict();

const legacySchulteEnvelopeSchema = z
  .object({
    schemaVersion: z.literal(LEGACY_SCHEMA_VERSION),
    settings: z
      .object({
        enabledSizes: z
          .array(legacySchulteSizeSchema)
          .min(1)
          .refine((sizes) => new Set(sizes).size === sizes.length),
      })
      .strict(),
    records: z.array(legacyTrainingRecordSchema).max(MAX_TRAINING_RECORDS),
  })
  .strict();

const largeGridEnvelopeSchema = z
  .object({
    schemaVersion: z.literal(LARGE_GRID_SCHEMA_VERSION),
    settings: z
      .object({
        enabledSizes: z
          .array(schulteGridSizeSchema)
          .min(1)
          .refine((sizes) => new Set(sizes).size === sizes.length),
      })
      .strict(),
    records: z.array(legacyTrainingRecordSchema).max(MAX_TRAINING_RECORDS),
  })
  .strict();

type LegacyTrainingRecord = z.infer<typeof legacyTrainingRecordSchema>;

export interface LocalStorageSchulteRepositoryOptions {
  readonly storage: Storage;
  readonly learner?: { readonly registry: ProfileRegistry; readonly id: string };
}

interface LoadedEnvelope {
  readonly envelope: SchulteRepositoryEnvelope;
  readonly recoveredFromInvalidStorage: boolean;
}

export class LocalStorageSchulteRepository implements SchulteRepository {
  readonly #storage: Storage;
  readonly #storageKey: string;

  constructor({ storage, learner }: LocalStorageSchulteRepositoryOptions) {
    this.#storage = storage;
    this.#storageKey =
      learner === undefined
        ? SCHULTE_REPOSITORY_STORAGE_KEY
        : learnerStorageKey(learner.registry, learner.id, "schulte-grid");
  }

  async load(): Promise<SchulteRepositorySnapshot> {
    return this.toSnapshot(this.readEnvelope());
  }

  async readRawBackup(): Promise<string> {
    let raw: string | null;
    try {
      raw = this.#storage.getItem(this.#storageKey);
    } catch {
      throw new Error("浏览器拒绝读取原始数据，未生成备份；请检查存储权限，不要清除数据。");
    }
    if (raw === null) throw new Error("当前没有舒尔特存储数据，未生成空备份。");
    return raw;
  }

  async restoreBackup(fileText: string, expectedRaw: string): Promise<string> {
    const envelope = parseSchulteRecovery(fileText);
    const current = this.#storage.getItem(this.#storageKey);
    if (current !== expectedRaw)
      throw new Error("预览后本地数据已变化，未恢复。请重新选择文件确认。");
    const backupKey = `${this.#storageKey}.before-restore.${crypto.randomUUID()}`;
    // Preserve the old value first. Quota failure here must prevent replacement.
    this.#storage.setItem(backupKey, current);
    if (this.#storage.getItem(this.#storageKey) !== current)
      throw new Error("本地数据已变化，未恢复；预恢复原文备份已保留。");
    this.writeEnvelope(envelope);
    return backupKey;
  }

  async saveSettings(input: unknown): Promise<SchulteRepositorySnapshot> {
    const settings = schulteSettingsSchema.parse(input);
    const enabledSizes = SCHULTE_GRID_SIZES.filter((size) => settings.enabledSizes.includes(size));
    const enabledModes = SCHULTE_TRAINING_MODES.filter((mode) =>
      settings.enabledModes.includes(mode),
    );
    const current = this.readEnvelope();
    const envelope = schulteRepositoryEnvelopeSchema.parse({
      ...current.envelope,
      settings: { enabledSizes, enabledModes },
    });
    this.writeEnvelope(envelope);
    return this.toSnapshot({ envelope, recoveredFromInvalidStorage: false });
  }

  async saveRecord(input: unknown): Promise<SchulteRepositorySnapshot> {
    const record = schulteTrainingRecordSchema.parse(input);
    const current = this.readEnvelope();
    const records = [
      record,
      ...current.envelope.records.filter((candidate) => candidate.id !== record.id),
    ].slice(0, MAX_TRAINING_RECORDS);
    const envelope = schulteRepositoryEnvelopeSchema.parse({
      ...current.envelope,
      records,
    });
    this.writeEnvelope(envelope);
    return this.toSnapshot({ envelope, recoveredFromInvalidStorage: false });
  }

  private readEnvelope(): LoadedEnvelope {
    const raw = this.#storage.getItem(this.#storageKey);
    if (raw === null) {
      const envelope = this.createSeedEnvelope();
      this.writeEnvelope(envelope);
      return { envelope, recoveredFromInvalidStorage: false };
    }

    try {
      const parsed: unknown = JSON.parse(raw);
      const result = schulteRepositoryEnvelopeSchema.safeParse(parsed);
      if (result.success) {
        return { envelope: result.data, recoveredFromInvalidStorage: false };
      }
      const legacyResult = legacySchulteEnvelopeSchema.safeParse(parsed);
      if (legacyResult.success) {
        const envelope = this.migrateLegacyEnvelope(
          [...legacyResult.data.settings.enabledSizes, ...SCHULTE_LARGE_GRID_SIZES],
          legacyResult.data.records,
        );
        this.writeEnvelope(envelope);
        return { envelope, recoveredFromInvalidStorage: false };
      }
      const largeGridResult = largeGridEnvelopeSchema.safeParse(parsed);
      if (largeGridResult.success) {
        const envelope = this.migrateLegacyEnvelope(
          largeGridResult.data.settings.enabledSizes,
          largeGridResult.data.records,
        );
        this.writeEnvelope(envelope);
        return { envelope, recoveredFromInvalidStorage: false };
      }
    } catch {
      throw new Error(
        "舒尔特数据无法读取或迁移，原始数据已保留。请勿清除浏览器数据，先备份后排查。",
      );
    }

    throw new Error(
      "舒尔特数据格式损坏或版本不受支持，原始数据已保留。已停止写入，请勿清除浏览器数据。",
    );
  }

  private createSeedEnvelope(): SchulteRepositoryEnvelope {
    return schulteRepositoryEnvelopeSchema.parse({
      schemaVersion: SCHULTE_REPOSITORY_SCHEMA_VERSION,
      settings: DEFAULT_SCHULTE_SETTINGS,
      records: [],
    });
  }

  private migrateLegacyEnvelope(
    enabledSizes: readonly z.infer<typeof schulteGridSizeSchema>[],
    records: readonly LegacyTrainingRecord[],
  ): SchulteRepositoryEnvelope {
    return schulteRepositoryEnvelopeSchema.parse({
      schemaVersion: SCHULTE_REPOSITORY_SCHEMA_VERSION,
      settings: {
        enabledSizes,
        enabledModes: SCHULTE_TRAINING_MODES,
      },
      records: records.map((record) => this.migrateLegacyRecord(record)),
    });
  }

  private migrateLegacyRecord(record: LegacyTrainingRecord): unknown {
    const middle = Math.ceil(record.clickIntervalsMs.length / 2);
    const firstHalfAverageMs = calculateAverage(record.clickIntervalsMs.slice(0, middle));
    const secondHalfAverageMs = calculateAverage(record.clickIntervalsMs.slice(middle));
    const fatigueChangePercent =
      firstHalfAverageMs === 0
        ? 0
        : Math.round(((secondHalfAverageMs - firstHalfAverageMs) / firstHalfAverageMs) * 10_000) /
          100;
    const fatigueTrend =
      fatigueChangePercent < -10 ? "faster" : fatigueChangePercent > 10 ? "slower" : "stable";
    return {
      ...record,
      targetSequence: Array.from(
        { length: record.gridSize * record.gridSize },
        (_, index) => index + 1,
      ),
      errorTargetIndexes: [],
      interruptionCount: 0,
      analysis: {
        clickIntervalsMs: record.clickIntervalsMs,
        firstHalfAverageMs,
        secondHalfAverageMs,
        fatigueChangePercent,
        fatigueTrend,
        errorPositions: [],
        interruptionCount: 0,
      },
    };
  }

  private writeEnvelope(envelope: SchulteRepositoryEnvelope): void {
    this.#storage.setItem(this.#storageKey, JSON.stringify(envelope));
  }

  private toSnapshot(state: LoadedEnvelope): SchulteRepositorySnapshot {
    return Object.freeze({
      settings: Object.freeze({
        enabledSizes: Object.freeze([...state.envelope.settings.enabledSizes]),
        enabledModes: Object.freeze([...state.envelope.settings.enabledModes]),
      }),
      records: Object.freeze(
        state.envelope.records.map((record) =>
          Object.freeze({
            ...record,
            gridOrder: Object.freeze([...record.gridOrder]),
            clickIntervalsMs: Object.freeze([...record.clickIntervalsMs]),
            targetSequence: Object.freeze([...record.targetSequence]),
            errorTargetIndexes: Object.freeze([...record.errorTargetIndexes]),
            analysis: Object.freeze({
              ...record.analysis,
              clickIntervalsMs: Object.freeze([...record.analysis.clickIntervalsMs]),
              errorPositions: Object.freeze(
                record.analysis.errorPositions.map((position) => Object.freeze({ ...position })),
              ),
            }),
          }),
        ),
      ),
      recoveredFromInvalidStorage: state.recoveredFromInvalidStorage,
    });
  }
}

export function createBrowserSchulteRepository(): SchulteRepository {
  if (typeof window === "undefined") {
    throw new Error("Browser Schulte repository is only available in the browser");
  }
  return new LocalStorageSchulteRepository({ storage: window.localStorage });
}
