// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { NUMBER_CODE_REPOSITORY_STORAGE_KEY } from "@/services/number-memory/local-storage-number-code-repository";

import { localDataMigrationEnvelopeSchema } from "./local-data-migration-schemas";

describe("local data migration input", () => {
  it("accepts a validated repository envelope", () => {
    expect(
      localDataMigrationEnvelopeSchema.parse({
        storageKey: NUMBER_CODE_REPOSITORY_STORAGE_KEY,
        envelope: { schemaVersion: 1, overrides: [] },
      }),
    ).toEqual({
      storageKey: NUMBER_CODE_REPOSITORY_STORAGE_KEY,
      envelope: { schemaVersion: 1, overrides: [] },
    });
  });

  it("rejects unknown storage keys and malformed envelopes", () => {
    expect(() =>
      localDataMigrationEnvelopeSchema.parse({
        storageKey: "focuslab.unknown.v1",
        envelope: { schemaVersion: 1 },
      }),
    ).toThrow();
    expect(() =>
      localDataMigrationEnvelopeSchema.parse({
        storageKey: NUMBER_CODE_REPOSITORY_STORAGE_KEY,
        envelope: { schemaVersion: 1, overrides: [{ number: 500 }] },
      }),
    ).toThrow();
  });
});
