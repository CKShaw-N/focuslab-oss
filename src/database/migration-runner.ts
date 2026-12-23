// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { createHash } from "node:crypto";
import { readdir, readFile } from "node:fs/promises";
import path from "node:path";

import { Client } from "pg";
import { z } from "zod";

import { normalizeDatabaseConnectionUrl } from "./connection-url";

const migrationDirectoryNameSchema = z
  .string()
  .regex(/^\d{14}_[a-z0-9_]+$/u, "Invalid migration directory name");
const migrationSqlSchema = z.string().trim().min(1, "Migration SQL must not be empty");
const migrationHistoryRowsSchema = z.array(
  z.object({
    id: migrationDirectoryNameSchema,
    checksum: z.string().regex(/^[a-f0-9]{64}$/u),
  }),
);

const migrationLockName = "focuslab_schema_migrations";

export interface DatabaseMigration {
  readonly id: string;
  readonly checksum: string;
  readonly legacyChecksums?: readonly string[];
  readonly sql: string;
}

export interface DatabaseMigrationDeploymentOptions {
  readonly connectionUrl: unknown;
  readonly migrationsDirectory: string;
}

export interface DatabaseMigrationDeploymentResult {
  readonly applied: number;
  readonly skipped: number;
}

function normalizeMigrationLineEndings(sql: string): string {
  return sql.replace(/\r\n?/gu, "\n");
}

function calculateRawMigrationChecksum(sql: string): string {
  return createHash("sha256").update(sql, "utf8").digest("hex");
}

export function calculateMigrationChecksum(sql: string): string {
  return calculateRawMigrationChecksum(normalizeMigrationLineEndings(sql));
}

export async function loadDatabaseMigrations(
  migrationsDirectory: string,
): Promise<readonly DatabaseMigration[]> {
  const entries = await readdir(migrationsDirectory, { withFileTypes: true });
  const directoryNames = entries
    .filter((entry) => entry.isDirectory())
    .map((entry) => migrationDirectoryNameSchema.parse(entry.name))
    .sort((left, right) => left.localeCompare(right));

  return Promise.all(
    directoryNames.map(async (id) => {
      const rawSql = await readFile(path.join(migrationsDirectory, id, "migration.sql"), "utf8");
      const sql = migrationSqlSchema.parse(rawSql);
      const normalizedSql = normalizeMigrationLineEndings(sql);
      const canonicalChecksum = calculateMigrationChecksum(normalizedSql);
      const crlfChecksum = calculateRawMigrationChecksum(normalizedSql.replace(/\n/gu, "\r\n"));

      return {
        id,
        checksum: canonicalChecksum,
        legacyChecksums: crlfChecksum === canonicalChecksum ? [] : [crlfChecksum],
        sql,
      } satisfies DatabaseMigration;
    }),
  );
}

export function planPendingMigrations(
  migrations: readonly DatabaseMigration[],
  historyRows: unknown,
): readonly DatabaseMigration[] {
  const appliedMigrations = migrationHistoryRowsSchema.parse(historyRows);
  const migrationsById = new Map(migrations.map((migration) => [migration.id, migration]));

  for (const appliedMigration of appliedMigrations) {
    const localMigration = migrationsById.get(appliedMigration.id);

    if (localMigration === undefined) {
      throw new Error(`Applied migration is missing locally: ${appliedMigration.id}`);
    }

    const acceptedChecksums = new Set([
      localMigration.checksum,
      ...(localMigration.legacyChecksums ?? []),
    ]);

    if (!acceptedChecksums.has(appliedMigration.checksum)) {
      throw new Error(`Applied migration checksum changed: ${appliedMigration.id}`);
    }
  }

  const appliedIds = new Set(appliedMigrations.map((migration) => migration.id));
  return migrations.filter((migration) => !appliedIds.has(migration.id));
}

export async function deployDatabaseMigrations(
  options: DatabaseMigrationDeploymentOptions,
): Promise<DatabaseMigrationDeploymentResult> {
  const connectionString = normalizeDatabaseConnectionUrl(options.connectionUrl);
  const migrations = await loadDatabaseMigrations(options.migrationsDirectory);
  const client = new Client({ connectionString });
  let lockAcquired = false;

  await client.connect();

  try {
    await client.query(`
      create table if not exists "focuslab_schema_migrations" (
        "id" text primary key,
        "checksum" text not null,
        "applied_at" timestamptz not null default now()
      )
    `);
    await client.query("select pg_advisory_lock(hashtext($1))", [migrationLockName]);
    lockAcquired = true;

    const history = await client.query(
      'select "id", "checksum" from "focuslab_schema_migrations" order by "id"',
    );
    const pendingMigrations = planPendingMigrations(migrations, history.rows);

    for (const migration of pendingMigrations) {
      await client.query("begin");

      try {
        await client.query(migration.sql);
        await client.query(
          'insert into "focuslab_schema_migrations" ("id", "checksum") values ($1, $2)',
          [migration.id, migration.checksum],
        );
        await client.query("commit");
      } catch (error: unknown) {
        await client.query("rollback");
        const cause = error instanceof Error ? error.message : "Unknown database error";
        throw new Error(`Migration failed: ${migration.id}. ${cause}`, { cause: error });
      }
    }

    return {
      applied: pendingMigrations.length,
      skipped: migrations.length - pendingMigrations.length,
    };
  } finally {
    if (lockAcquired) {
      await client.query("select pg_advisory_unlock(hashtext($1))", [migrationLockName]);
    }

    await client.end();
  }
}
