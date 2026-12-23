// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

const postgresConnectionUrlSchema = z.url().refine((value) => {
  const protocol = new URL(value).protocol;
  return protocol === "postgresql:" || protocol === "postgres:";
}, "Database connection URL must use the PostgreSQL protocol");

export function validateDatabaseConnectionUrl(input: unknown): string {
  const value = postgresConnectionUrlSchema.parse(input);
  const url = new URL(value);

  if (url.hostname.endsWith(".supabase.com") && !url.searchParams.has("sslmode")) {
    url.searchParams.set("sslmode", "require");
  }

  return url.toString();
}

export function normalizeDatabaseConnectionUrl(input: unknown): string {
  const url = new URL(validateDatabaseConnectionUrl(input));

  if (url.hostname.endsWith(".supabase.com")) {
    if (url.searchParams.get("sslmode") === "require" && !url.searchParams.has("uselibpqcompat")) {
      url.searchParams.set("uselibpqcompat", "true");
    }
  }

  return url.toString();
}
