// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import "dotenv/config";

import { defineConfig } from "prisma/config";

import { validateDatabaseConnectionUrl } from "./src/database/connection-url";

const localValidationUrl = "postgresql://focuslab:focuslab@localhost:5432/focuslab";
const configuredDatabaseUrl =
  process.env.DIRECT_URL ?? process.env.DATABASE_URL ?? localValidationUrl;

export default defineConfig({
  schema: "prisma/schema.prisma",
  migrations: {
    path: "prisma/migrations",
  },
  datasource: {
    url: validateDatabaseConnectionUrl(configuredDatabaseUrl),
  },
});
