// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import "dotenv/config";

import { deployDatabaseMigrations } from "../src/database/migration-runner";

async function main(): Promise<void> {
  const result = await deployDatabaseMigrations({
    connectionUrl: process.env.DIRECT_URL ?? process.env.DATABASE_URL,
    migrationsDirectory: "prisma/migrations",
  });

  console.log(`Applied migrations: ${result.applied}`);
  console.log(`Already current: ${result.skipped}`);
}

main().catch((error: unknown) => {
  const message = error instanceof Error ? error.message : "Unknown migration error";
  console.error(message);
  process.exitCode = 1;
});
