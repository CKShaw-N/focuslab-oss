// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { normalizeDatabaseConnectionUrl, validateDatabaseConnectionUrl } from "./connection-url";

describe("database connection URL", () => {
  it("requires TLS for Supabase without changing credentials", () => {
    const result = normalizeDatabaseConnectionUrl(
      "postgresql://focuslab:secret@aws-0-ap-southeast-2.pooler.supabase.com:5432/postgres",
    );
    const url = new URL(result);

    expect(url.username).toBe("focuslab");
    expect(url.password).toBe("secret");
    expect(url.searchParams.get("sslmode")).toBe("require");
    expect(url.searchParams.get("uselibpqcompat")).toBe("true");
  });

  it("uses libpq-compatible TLS semantics for an explicit Supabase require mode", () => {
    const result = normalizeDatabaseConnectionUrl(
      "postgresql://focuslab:secret@aws-0-ap-southeast-2.pooler.supabase.com:5432/postgres?sslmode=require",
    );

    expect(new URL(result).searchParams.get("uselibpqcompat")).toBe("true");
  });

  it("keeps node-pg compatibility parameters out of Prisma CLI URLs", () => {
    const result = validateDatabaseConnectionUrl(
      "postgresql://focuslab:secret@aws-0-ap-southeast-2.pooler.supabase.com:5432/postgres?sslmode=require",
    );

    expect(new URL(result).searchParams.has("uselibpqcompat")).toBe(false);
  });

  it("preserves an explicitly configured SSL mode", () => {
    const result = normalizeDatabaseConnectionUrl(
      "postgresql://focuslab:secret@db.example.com:5432/focuslab?sslmode=verify-full",
    );

    expect(new URL(result).searchParams.get("sslmode")).toBe("verify-full");
  });

  it.each([undefined, "", "https://example.com/database", "not-a-url"])(
    "rejects an invalid external connection value: %s",
    (value) => {
      expect(() => normalizeDatabaseConnectionUrl(value)).toThrow();
    },
  );
});
