// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";
import { learnerStorageKey, type ProfileRegistry } from "@/modules/learner-profiles/profiles";

import {
  NUMBER_CODE_REPOSITORY_SCHEMA_VERSION,
  numberCodeExportBundleSchema,
  numberCodeRepositoryEnvelopeSchema,
  numberCodeUpdateSchema,
  numberCodeValueSchema,
  resolveNumberCodes,
  type NumberCodeOverride,
  type NumberCodeRepository,
  type NumberCodeRepositoryEnvelope,
  type NumberCodeRepositorySnapshot,
} from "@/modules/number-memory";

export const NUMBER_CODE_REPOSITORY_STORAGE_KEY = "focuslab.number-codes.v1";

const importJsonTextSchema = z.string().min(1, "请输入 JSON 内容").max(5_000_000);

export interface LocalStorageNumberCodeRepositoryOptions {
  readonly storage: Storage;
  readonly learner?: { readonly registry: ProfileRegistry; readonly id: string };
  readonly now?: () => Date;
}

interface LoadedEnvelope {
  readonly envelope: NumberCodeRepositoryEnvelope;
  readonly recoveredFromInvalidStorage: boolean;
}

export class LocalStorageNumberCodeRepository implements NumberCodeRepository {
  readonly #storage: Storage;
  readonly #storageKey: string;
  readonly #now: () => Date;

  constructor({
    now = () => new Date(),
    storage,
    learner,
  }: LocalStorageNumberCodeRepositoryOptions) {
    this.#storage = storage;
    this.#storageKey =
      learner === undefined
        ? NUMBER_CODE_REPOSITORY_STORAGE_KEY
        : learnerStorageKey(learner.registry, learner.id, "number-memory");
    this.#now = now;
  }

  async load(): Promise<NumberCodeRepositorySnapshot> {
    return this.toSnapshot(this.readEnvelope());
  }

  async saveOverride(input: unknown): Promise<NumberCodeRepositorySnapshot> {
    const update = numberCodeUpdateSchema.parse(input);
    const current = this.readEnvelope();
    const override: NumberCodeOverride = {
      ...update,
      updatedAt: this.#now().toISOString(),
    };
    return this.saveEnvelope({
      ...current.envelope,
      overrides: [
        override,
        ...current.envelope.overrides.filter((candidate) => candidate.number !== update.number),
      ].sort((left, right) => left.number - right.number),
    });
  }

  async restoreDefault(input: unknown): Promise<NumberCodeRepositorySnapshot> {
    const number = numberCodeValueSchema.parse(input);
    const current = this.readEnvelope();
    return this.saveEnvelope({
      ...current.envelope,
      overrides: current.envelope.overrides.filter((override) => override.number !== number),
    });
  }

  async restoreAllDefaults(): Promise<NumberCodeRepositorySnapshot> {
    this.readEnvelope();
    return this.saveEnvelope({
      schemaVersion: NUMBER_CODE_REPOSITORY_SCHEMA_VERSION,
      overrides: [],
    });
  }

  async importJson(input: unknown): Promise<NumberCodeRepositorySnapshot> {
    const jsonText = importJsonTextSchema.parse(input);
    let parsed: unknown;
    try {
      parsed = JSON.parse(jsonText);
    } catch {
      throw new Error("导入内容不是有效 JSON");
    }
    const bundle = numberCodeExportBundleSchema.parse(parsed);
    const current = this.readEnvelope();
    const importedNumbers = new Set(bundle.overrides.map((override) => override.number));
    return this.saveEnvelope({
      ...current.envelope,
      overrides: [
        ...bundle.overrides,
        ...current.envelope.overrides.filter((override) => !importedNumbers.has(override.number)),
      ].sort((left, right) => left.number - right.number),
    });
  }

  async exportJson(): Promise<string> {
    const bundle = numberCodeExportBundleSchema.parse({
      schemaVersion: NUMBER_CODE_REPOSITORY_SCHEMA_VERSION,
      exportedAt: this.#now().toISOString(),
      overrides: this.readEnvelope().envelope.overrides,
    });
    return JSON.stringify(bundle, null, 2);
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
      const result = numberCodeRepositoryEnvelopeSchema.safeParse(parsed);
      if (result.success) return { envelope: result.data, recoveredFromInvalidStorage: false };
    } catch {
      // Invalid JSON follows the validated recovery path below.
    }
    throw new Error("数字编码数据损坏或版本不兼容，已停止读写并保留原始数据。请勿清除浏览器数据。");
  }

  private createSeedEnvelope(): NumberCodeRepositoryEnvelope {
    return numberCodeRepositoryEnvelopeSchema.parse({
      schemaVersion: NUMBER_CODE_REPOSITORY_SCHEMA_VERSION,
      overrides: [],
    });
  }

  private saveEnvelope(input: unknown): NumberCodeRepositorySnapshot {
    const envelope = numberCodeRepositoryEnvelopeSchema.parse(input);
    this.writeEnvelope(envelope);
    return this.toSnapshot({ envelope, recoveredFromInvalidStorage: false });
  }

  private writeEnvelope(envelope: NumberCodeRepositoryEnvelope): void {
    this.#storage.setItem(this.#storageKey, JSON.stringify(envelope));
  }

  private toSnapshot(state: LoadedEnvelope): NumberCodeRepositorySnapshot {
    const overrides = Object.freeze(
      state.envelope.overrides.map((override) => Object.freeze({ ...override })),
    );
    return Object.freeze({
      codes: resolveNumberCodes(overrides),
      overrides,
      recoveredFromInvalidStorage: state.recoveredFromInvalidStorage,
    });
  }
}

export function createBrowserNumberCodeRepository(): NumberCodeRepository {
  if (typeof window === "undefined") {
    throw new Error("Browser number code repository is only available in the browser");
  }
  return new LocalStorageNumberCodeRepository({ storage: window.localStorage });
}
