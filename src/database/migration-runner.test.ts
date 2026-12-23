// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import {
  calculateMigrationChecksum,
  planPendingMigrations,
  type DatabaseMigration,
} from "./migration-runner";

function createMigration(id: string, sql: string): DatabaseMigration {
  return {
    id,
    sql,
    checksum: calculateMigrationChecksum(sql),
  };
}

describe("database migration runner", () => {
  it("calculates stable migration checksums", () => {
    expect(calculateMigrationChecksum("select 1")).toBe(calculateMigrationChecksum("select 1"));
    expect(calculateMigrationChecksum("select 1")).not.toBe(calculateMigrationChecksum("select 2"));
  });

  it("treats Windows and Unix line endings as the same migration content", () => {
    expect(calculateMigrationChecksum("select 1;\r\nselect 2;\r\n")).toBe(
      calculateMigrationChecksum("select 1;\nselect 2;\n"),
    );
  });

  it("plans only migrations that have not been applied", () => {
    const first = createMigration("20260716000000_initial_focuslab", "select 1");
    const second = createMigration("20260716000001_add_index", "select 2");

    expect(
      planPendingMigrations([first, second], [{ id: first.id, checksum: first.checksum }]),
    ).toEqual([second]);
  });

  it("rejects changed migration history", () => {
    const migration = createMigration("20260716000000_initial_focuslab", "select 1");

    expect(() =>
      planPendingMigrations([migration], [{ id: migration.id, checksum: "0".repeat(64) }]),
    ).toThrow(`Applied migration checksum changed: ${migration.id}`);
  });

  it("accepts an explicitly recorded legacy line-ending checksum", () => {
    const migration = {
      ...createMigration("20260716000000_initial_focuslab", "select 1"),
      legacyChecksums: ["a".repeat(64)],
    } satisfies DatabaseMigration;

    expect(
      planPendingMigrations([migration], [{ id: migration.id, checksum: "a".repeat(64) }]),
    ).toEqual([]);
  });

  it("rejects malformed external migration history", () => {
    const migration = createMigration("20260716000000_initial_focuslab", "select 1");

    expect(() => planPendingMigrations([migration], [{ id: "../unsafe" }])).toThrow();
  });
});
