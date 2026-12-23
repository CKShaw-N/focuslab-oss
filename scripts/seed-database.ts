// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import "dotenv/config";

import { disconnectPrismaClient, getPrismaClient } from "../src/database/prisma-client";
import { seedDatabase } from "../src/database/seed";
import { PostgresqlModuleRepository } from "../src/services/modules/postgresql-module-repository";

async function main(): Promise<void> {
  const client = getPrismaClient();
  const result = await seedDatabase(new PostgresqlModuleRepository({ client }));
  console.log(`Configured modules: ${result.configuredModules}`);
  console.log(`Enabled modules: ${result.activeModules}`);
}

main()
  .catch((error: unknown) => {
    const message = error instanceof Error ? error.message : "Unknown database seed error";
    console.error(message);
    process.exitCode = 1;
  })
  .finally(() => disconnectPrismaClient());
