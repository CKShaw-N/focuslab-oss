// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import {
  ARITHMETIC_MAX_RECORDS,
  ARITHMETIC_REPOSITORY_SCHEMA_VERSION,
  DEFAULT_ARITHMETIC_SETTINGS,
  arithmeticRepositoryEnvelopeSchema,
  arithmeticSessionRecordSchema,
  arithmeticSettingsSchema,
  type ArithmeticRepository,
  type ArithmeticRepositoryEnvelope,
  type ArithmeticRepositorySnapshot,
  type ArithmeticSessionRecord,
} from "@/modules/arithmetic";

import { learnerStorageKey, type ProfileRegistry } from "@/modules/learner-profiles/profiles";

export const ARITHMETIC_REPOSITORY_STORAGE_KEY = "focuslab.arithmetic.v1";

export interface LocalStorageArithmeticRepositoryOptions {
  readonly storage: Storage;
  readonly learner?: { readonly registry: ProfileRegistry; readonly id: string };
}

interface LoadedEnvelope {
  readonly envelope: ArithmeticRepositoryEnvelope;
  readonly recoveredFromInvalidStorage: boolean;
}

export class LocalStorageArithmeticRepository implements ArithmeticRepository {
  readonly #storage: Storage;
  readonly #storageKey: string;

  constructor({ storage, learner }: LocalStorageArithmeticRepositoryOptions) {
    this.#storage = storage;
    this.#storageKey =
      learner === undefined
        ? ARITHMETIC_REPOSITORY_STORAGE_KEY
        : learnerStorageKey(learner.registry, learner.id, "arithmetic");
  }

  async load(): Promise<ArithmeticRepositorySnapshot> {
    return this.toSnapshot(this.readEnvelope());
  }

  async saveSettings(input: unknown): Promise<ArithmeticRepositorySnapshot> {
    const settings = arithmeticSettingsSchema.parse(input);
    const current = this.readEnvelope();
    return this.saveEnvelope({ ...current.envelope, settings });
  }

  async saveRecord(input: unknown): Promise<ArithmeticRepositorySnapshot> {
    const record = arithmeticSessionRecordSchema.parse(input);
    const current = this.readEnvelope();
    return this.saveEnvelope({
      ...current.envelope,
      records: [record, ...current.envelope.records.filter((item) => item.id !== record.id)].slice(
        0,
        ARITHMETIC_MAX_RECORDS,
      ),
    });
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
      const result = arithmeticRepositoryEnvelopeSchema.safeParse(parsed);
      if (result.success) return { envelope: result.data, recoveredFromInvalidStorage: false };
    } catch {
      // Invalid JSON follows the validated recovery path below.
    }
    // Preserve the exact original value, including unsupported future versions.
    // Every mutation reads here first, so invalid data cannot be overwritten by a save.
    throw new Error(
      "心算记录格式损坏或版本不兼容，已停止读写并保留原始数据。请勿清理浏览器数据；需要先备份并处理原记录后再继续。",
    );
  }

  private createSeedEnvelope(): ArithmeticRepositoryEnvelope {
    return arithmeticRepositoryEnvelopeSchema.parse({
      schemaVersion: ARITHMETIC_REPOSITORY_SCHEMA_VERSION,
      settings: DEFAULT_ARITHMETIC_SETTINGS,
      records: [],
    });
  }

  private saveEnvelope(input: unknown): ArithmeticRepositorySnapshot {
    const envelope = arithmeticRepositoryEnvelopeSchema.parse(input);
    this.writeEnvelope(envelope);
    return this.toSnapshot({ envelope, recoveredFromInvalidStorage: false });
  }

  private writeEnvelope(envelope: ArithmeticRepositoryEnvelope): void {
    this.#storage.setItem(this.#storageKey, JSON.stringify(envelope));
  }

  private freezeRecord(record: ArithmeticSessionRecord): ArithmeticSessionRecord {
    const attempts = record.attempts.map((attempt) => ({
      ...attempt,
      question: {
        ...attempt.question,
        answer: { ...attempt.question.answer },
      },
      submittedAnswer: { ...attempt.submittedAnswer },
    }));
    return Object.freeze({
      ...record,
      settings: Object.freeze({ ...record.settings }),
      attempts,
    });
  }

  private toSnapshot(state: LoadedEnvelope): ArithmeticRepositorySnapshot {
    return Object.freeze({
      settings: Object.freeze({ ...state.envelope.settings }),
      records: Object.freeze(state.envelope.records.map((record) => this.freezeRecord(record))),
      recoveredFromInvalidStorage: state.recoveredFromInvalidStorage,
    });
  }
}

export function createBrowserArithmeticRepository(): ArithmeticRepository {
  if (typeof window === "undefined") {
    throw new Error("Browser arithmetic repository is only available in the browser");
  }
  return new LocalStorageArithmeticRepository({ storage: window.localStorage });
}
