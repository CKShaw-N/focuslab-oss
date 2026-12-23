// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

import { validateDatabaseConnectionUrl } from "@/database/connection-url";

export const releaseProfileSchema = z.enum(["development", "production"]);

export type ReleaseProfile = z.infer<typeof releaseProfileSchema>;

const environmentRecordSchema = z.object({}).loose();

const databaseUrlSchema = z
  .string()
  .trim()
  .min(1, "is required")
  .max(4096, "is too long")
  .superRefine((value, context) => {
    try {
      validateDatabaseConnectionUrl(value);
    } catch {
      context.addIssue({
        code: "custom",
        message: "must be a valid PostgreSQL connection URL",
      });
    }
  });

const optionalTextSchema = z.string().trim().min(1).max(4096).optional();
const optionalSupabaseKeySchema = z.string().trim().min(20).max(4096).optional();
const optionalSupabaseUrlSchema = z.url().max(2048).optional();

const releaseEnvironmentFieldsSchema = z
  .object({
    DATABASE_URL: databaseUrlSchema,
    DIRECT_URL: databaseUrlSchema,
    FOCUSLAB_ALLOW_LOCAL_GUARDIAN_LOGIN: z.enum(["true", "false"]).default("false"),
    NEXT_PUBLIC_DATABASE_URL: optionalTextSchema,
    NEXT_PUBLIC_DIRECT_URL: optionalTextSchema,
    NEXT_PUBLIC_FOCUSLAB_GUARDIAN_SESSION_SECRET: optionalTextSchema,
    NEXT_PUBLIC_SUPABASE_ANON_KEY: optionalTextSchema,
    SUPABASE_ANON_KEY: optionalSupabaseKeySchema,
    SUPABASE_AUTH_REDIRECT_URL: optionalSupabaseUrlSchema,
    SUPABASE_URL: optionalSupabaseUrlSchema,
  })
  .strict();

const placeholderPattern = /(?:replace[-_ ]?with|your[-_ ]?project|example\.com|change[-_ ]?me)/iu;
const localHostnamePattern = /^(?:localhost|127(?:\.\d{1,3}){3}|\[?::1\]?)$/iu;

function isLocalUrl(value: string): boolean {
  try {
    return localHostnamePattern.test(new URL(value).hostname);
  } catch {
    return false;
  }
}

export interface ReleaseEnvironmentReport {
  readonly checks: readonly string[];
  readonly profile: ReleaseProfile;
}

const completedChecks = Object.freeze([
  "database runtime connection",
  "database migration connection",
  "guardian authentication boundary",
  "Supabase Auth configuration consistency",
  "server-only secret boundary",
]);

export function validateReleaseEnvironment(
  environmentInput: unknown,
  profileInput: unknown = "development",
): ReleaseEnvironmentReport {
  const environment = environmentRecordSchema.parse(environmentInput);
  const profile = releaseProfileSchema.parse(profileInput);
  const fields = releaseEnvironmentFieldsSchema
    .superRefine((data, context) => {
      const supabaseValues = [
        data.SUPABASE_ANON_KEY,
        data.SUPABASE_AUTH_REDIRECT_URL,
        data.SUPABASE_URL,
      ];
      const configuredSupabaseValues = supabaseValues.filter(
        (value): value is string => value !== undefined,
      );
      if (configuredSupabaseValues.length > 0 && configuredSupabaseValues.length < 3) {
        context.addIssue({
          code: "custom",
          message:
            "SUPABASE_URL, SUPABASE_ANON_KEY and SUPABASE_AUTH_REDIRECT_URL must be configured together",
          path: ["SUPABASE_URL"],
        });
      }

      const publicSecretFields = [
        ["NEXT_PUBLIC_DATABASE_URL", data.NEXT_PUBLIC_DATABASE_URL],
        ["NEXT_PUBLIC_DIRECT_URL", data.NEXT_PUBLIC_DIRECT_URL],
        [
          "NEXT_PUBLIC_FOCUSLAB_GUARDIAN_SESSION_SECRET",
          data.NEXT_PUBLIC_FOCUSLAB_GUARDIAN_SESSION_SECRET,
        ],
        ["NEXT_PUBLIC_SUPABASE_ANON_KEY", data.NEXT_PUBLIC_SUPABASE_ANON_KEY],
      ] as const;

      for (const [field, value] of publicSecretFields) {
        if (value) {
          context.addIssue({
            code: "custom",
            message: "must not be defined; authentication and database settings are server-only",
            path: [field],
          });
        }
      }

      if (profile !== "production") return;

      for (const [field, value] of [
        ["SUPABASE_ANON_KEY", data.SUPABASE_ANON_KEY],
        ["SUPABASE_AUTH_REDIRECT_URL", data.SUPABASE_AUTH_REDIRECT_URL],
        ["SUPABASE_URL", data.SUPABASE_URL],
      ] as const) {
        if (!value) {
          context.addIssue({
            code: "custom",
            message: "is required for production",
            path: [field],
          });
        }
      }

      if (data.FOCUSLAB_ALLOW_LOCAL_GUARDIAN_LOGIN !== "false") {
        context.addIssue({
          code: "custom",
          message: "must be false in production",
          path: ["FOCUSLAB_ALLOW_LOCAL_GUARDIAN_LOGIN"],
        });
      }

      for (const field of ["DATABASE_URL", "DIRECT_URL"] as const) {
        const value = data[field];
        if (placeholderPattern.test(value) || isLocalUrl(value)) {
          context.addIssue({
            code: "custom",
            message: "must reference a non-local production database without placeholder values",
            path: [field],
          });
        }
      }

      if (data.SUPABASE_ANON_KEY && placeholderPattern.test(data.SUPABASE_ANON_KEY)) {
        context.addIssue({
          code: "custom",
          message: "must not contain a placeholder value",
          path: ["SUPABASE_ANON_KEY"],
        });
      }

      if (data.SUPABASE_URL) {
        const supabaseUrl = new URL(data.SUPABASE_URL);
        if (
          supabaseUrl.protocol !== "https:" ||
          isLocalUrl(data.SUPABASE_URL) ||
          placeholderPattern.test(data.SUPABASE_URL)
        ) {
          context.addIssue({
            code: "custom",
            message: "must be a non-local HTTPS production URL without placeholder values",
            path: ["SUPABASE_URL"],
          });
        }
      }

      if (data.SUPABASE_AUTH_REDIRECT_URL) {
        const redirectUrl = new URL(data.SUPABASE_AUTH_REDIRECT_URL);
        if (
          redirectUrl.protocol !== "https:" ||
          isLocalUrl(data.SUPABASE_AUTH_REDIRECT_URL) ||
          placeholderPattern.test(data.SUPABASE_AUTH_REDIRECT_URL)
        ) {
          context.addIssue({
            code: "custom",
            message: "must be a non-local HTTPS production URL without placeholder values",
            path: ["SUPABASE_AUTH_REDIRECT_URL"],
          });
        }
        if (redirectUrl.pathname.replace(/\/+$/u, "") !== "/auth/reset") {
          context.addIssue({
            code: "custom",
            message: "must end with /auth/reset",
            path: ["SUPABASE_AUTH_REDIRECT_URL"],
          });
        }
      }
    })
    .parse({
      DATABASE_URL: environment.DATABASE_URL,
      DIRECT_URL: environment.DIRECT_URL,
      FOCUSLAB_ALLOW_LOCAL_GUARDIAN_LOGIN: environment.FOCUSLAB_ALLOW_LOCAL_GUARDIAN_LOGIN,
      NEXT_PUBLIC_DATABASE_URL: environment.NEXT_PUBLIC_DATABASE_URL,
      NEXT_PUBLIC_DIRECT_URL: environment.NEXT_PUBLIC_DIRECT_URL,
      NEXT_PUBLIC_FOCUSLAB_GUARDIAN_SESSION_SECRET:
        environment.NEXT_PUBLIC_FOCUSLAB_GUARDIAN_SESSION_SECRET,
      NEXT_PUBLIC_SUPABASE_ANON_KEY: environment.NEXT_PUBLIC_SUPABASE_ANON_KEY,
      SUPABASE_ANON_KEY: environment.SUPABASE_ANON_KEY,
      SUPABASE_AUTH_REDIRECT_URL: environment.SUPABASE_AUTH_REDIRECT_URL,
      SUPABASE_URL: environment.SUPABASE_URL,
    });

  void fields;
  return { checks: completedChecks, profile };
}
