// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { validateReleaseEnvironment } from "./release-environment";

const productionEnvironment = {
  DATABASE_URL: "postgresql://focuslab:secret@db.example.net:5432/focuslab?sslmode=require",
  DIRECT_URL: "postgresql://focuslab:secret@db.example.net:5432/focuslab?sslmode=require",
  FOCUSLAB_ALLOW_LOCAL_GUARDIAN_LOGIN: "false",
  SUPABASE_ANON_KEY: "a-production-anon-key-with-more-than-twenty-characters",
  SUPABASE_AUTH_REDIRECT_URL: "https://app.focuslab.test/auth/reset",
  SUPABASE_URL: "https://project.supabase.co",
} as const;

describe("release environment", () => {
  it("accepts local development connections and a complete auth configuration", () => {
    const report = validateReleaseEnvironment(
      {
        ...productionEnvironment,
        DATABASE_URL: "postgresql://focuslab:secret@localhost:5432/focuslab",
        DIRECT_URL: "postgresql://focuslab:secret@localhost:5432/focuslab",
        SUPABASE_AUTH_REDIRECT_URL: "http://localhost:3000/auth/reset",
      },
      "development",
    );

    expect(report.profile).toBe("development");
    expect(report.checks).toContain("server-only secret boundary");
  });

  it("accepts a production environment with private server-only settings", () => {
    expect(validateReleaseEnvironment(productionEnvironment, "production").profile).toBe(
      "production",
    );
  });

  it("rejects local, placeholder, and insecure production settings", () => {
    expect(() =>
      validateReleaseEnvironment(
        {
          ...productionEnvironment,
          DATABASE_URL: "postgresql://focuslab:secret@localhost:5432/focuslab",
          DIRECT_URL: "postgresql://focuslab:secret@localhost:5432/focuslab",
          FOCUSLAB_ALLOW_LOCAL_GUARDIAN_LOGIN: "true",
          SUPABASE_ANON_KEY: "replace-with-your-project-anon-key",
          SUPABASE_AUTH_REDIRECT_URL: "http://localhost:3000/reset",
          SUPABASE_URL: "https://your-project.supabase.co",
        },
        "production",
      ),
    ).toThrow();
  });

  it("rejects partial Supabase Auth configuration", () => {
    expect(() =>
      validateReleaseEnvironment(
        {
          DATABASE_URL: productionEnvironment.DATABASE_URL,
          DIRECT_URL: productionEnvironment.DIRECT_URL,
          SUPABASE_URL: productionEnvironment.SUPABASE_URL,
        },
        "development",
      ),
    ).toThrow();
  });

  it("rejects secrets exposed through NEXT_PUBLIC variables", () => {
    expect(() =>
      validateReleaseEnvironment(
        {
          ...productionEnvironment,
          NEXT_PUBLIC_DATABASE_URL: productionEnvironment.DATABASE_URL,
        },
        "production",
      ),
    ).toThrow();
  });
});
