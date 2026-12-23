// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { readFileSync } from "node:fs";
import { resolve } from "node:path";

import { describe, expect, it } from "vitest";

const workspaceFile = (...segments: readonly string[]) => resolve(process.cwd(), ...segments);

const schema = readFileSync(workspaceFile("prisma", "schema.prisma"), "utf8");
const migration =
  readFileSync(
    workspaceFile("prisma", "migrations", "20260716000000_initial_focuslab", "migration.sql"),
    "utf8",
  ) +
  readFileSync(
    workspaceFile(
      "prisma",
      "migrations",
      "20260717000000_guardian_device_sessions",
      "migration.sql",
    ),
    "utf8",
  ) +
  readFileSync(
    workspaceFile(
      "prisma",
      "migrations",
      "20260717120000_guardian_security_events",
      "migration.sql",
    ),
    "utf8",
  ) +
  readFileSync(
    workspaceFile(
      "prisma",
      "migrations",
      "20260717150000_guardian_security_notification_policy",
      "migration.sql",
    ),
    "utf8",
  );

const requiredModels = [
  "User",
  "ChildProfile",
  "ModuleDefinition",
  "ModuleInstallation",
  "ModuleSetting",
  "ParentModulePermission",
  "DailyTask",
  "TrainingSession",
  "TrainingEvent",
  "FlashcardDeck",
  "Flashcard",
  "ReviewRecord",
  "NumberCode",
  "ArithmeticSession",
  "OperationLog",
  "DataMigrationReceipt",
  "GuardianDeviceSession",
  "GuardianSecurityNotificationPreference",
] as const;

const requiredTables = [
  "users",
  "child_profiles",
  "module_definitions",
  "module_installations",
  "module_settings",
  "parent_module_permissions",
  "daily_tasks",
  "training_sessions",
  "training_events",
  "flashcard_decks",
  "flashcards",
  "review_records",
  "number_codes",
  "arithmetic_sessions",
  "operation_logs",
  "data_migration_receipts",
  "guardian_device_sessions",
  "guardian_security_notification_preferences",
] as const;

describe("Prisma persistence contract", () => {
  it("contains every phase 10 entity", () => {
    requiredModels.forEach((model) => {
      expect(schema).toMatch(new RegExp(`model\\s+${model}\\s+\\{`));
    });

    requiredTables.forEach((table) => {
      expect(migration).toContain(`CREATE TABLE "${table}"`);
    });
  });

  it("protects every relation from cascading physical deletion", () => {
    const relationLines = schema
      .split(/\r?\n/u)
      .filter((line) => line.includes("@relation(") && line.includes("fields:"));

    expect(relationLines.length).toBeGreaterThan(0);
    relationLines.forEach((line) => {
      expect(line).toContain("onDelete: Restrict");
      expect(line).toContain("onUpdate: Cascade");
    });
    expect(schema).not.toContain("onDelete: Cascade");
    expect(migration).not.toContain("ON DELETE CASCADE");

    const foreignKeys = migration.match(/ADD CONSTRAINT .*_fkey/gu) ?? [];
    const restrictedForeignKeys = migration.match(/ON DELETE RESTRICT/gu) ?? [];
    expect(restrictedForeignKeys).toHaveLength(foreignKeys.length);
  });

  it("enforces database boundaries for externally supplied values", () => {
    [
      "child_profiles_age_check",
      "module_definitions_age_range_check",
      "parent_module_permissions_minutes_check",
      "daily_tasks_target_minutes_check",
      "flashcards_familiarity_check",
      "review_records_interval_check",
      "number_codes_number_check",
      "arithmetic_sessions_operand_check",
      "arithmetic_sessions_difficulty_check",
      "data_migration_receipts_version_check",
      "guardian_device_sessions_expiry_check",
      "guardian_device_sessions_revocation_check",
    ].forEach((constraint) => {
      expect(migration).toContain(`CONSTRAINT "${constraint}"`);
    });
  });

  it("keeps active number codes unique without erasing soft-deleted history", () => {
    expect(migration).toContain('INDEX "number_codes_active_system_number_key"');
    expect(migration).toContain('INDEX "number_codes_active_child_number_key"');
    expect(migration).toContain('"deletedAt" IS NULL');
    expect(migration).toContain("number_codes_source_owner_check");
  });

  it("keeps guardian security audit history while tracking acknowledgement separately", () => {
    expect(schema).toContain("acknowledgedAt");
    expect(migration).toContain('ADD COLUMN "acknowledgedAt"');
    expect(migration).toContain('UPDATE "operation_logs"');
    expect(migration).toContain('"acknowledgedAt" = "occurredAt"');
    expect(migration).not.toContain('DELETE FROM "operation_logs"');
  });

  it("adds severity preferences and reversible archival without deleting audit history", () => {
    expect(schema).toContain("enum GuardianSecurityEventSeverity");
    expect(schema).toContain("GuardianSecurityNotificationPreference");
    expect(schema).toContain("archivedAt");
    expect(schema).toContain("securitySeverity");
    expect(migration).toContain('CREATE TYPE "GuardianSecurityEventSeverity"');
    expect(migration).toContain('CREATE TABLE "guardian_security_notification_preferences"');
    expect(migration).toContain('ADD COLUMN "archivedAt"');
    expect(migration).toContain('ADD COLUMN "securitySeverity"');
    expect(migration).not.toContain('DELETE FROM "operation_logs"');
  });
});
