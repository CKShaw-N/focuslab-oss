// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { PrismaPg } from "@prisma/adapter-pg";

import { PrismaClient } from "@/generated/prisma/client";

import { normalizeDatabaseConnectionUrl } from "./connection-url";

interface FocusLabDatabaseGlobals {
  focusLabPrismaClient?: PrismaClient;
}

const databaseGlobals = globalThis as typeof globalThis & FocusLabDatabaseGlobals;

function createPrismaClient(): PrismaClient {
  if (typeof window !== "undefined") {
    throw new Error("Prisma Client is only available on the server");
  }

  const adapter = new PrismaPg({
    connectionString: normalizeDatabaseConnectionUrl(process.env.DATABASE_URL),
  });

  return new PrismaClient({ adapter });
}

export function getPrismaClient(): PrismaClient {
  databaseGlobals.focusLabPrismaClient ??= createPrismaClient();
  return databaseGlobals.focusLabPrismaClient;
}

export async function disconnectPrismaClient(): Promise<void> {
  if (databaseGlobals.focusLabPrismaClient === undefined) return;

  await databaseGlobals.focusLabPrismaClient.$disconnect();
  delete databaseGlobals.focusLabPrismaClient;
}
