// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

export const guardianEmailSchema = z
  .string()
  .trim()
  .email()
  .max(254)
  .transform((value) => value.toLowerCase());

export const productionGuardianLoginSchema = z
  .object({
    email: guardianEmailSchema,
    password: z.string().min(8).max(128),
  })
  .strict();

export const productionGuardianRecoverySchema = z
  .object({
    email: guardianEmailSchema,
  })
  .strict();

export const productionGuardianPasswordUpdateSchema = z
  .object({
    accessToken: z.string().min(20).max(8192),
    password: z.string().min(8).max(128),
  })
  .strict();

export const productionAuthTokenSchema = z.string().min(20).max(8192);

export const productionGuardianSessionAccountSchema = z
  .object({
    email: guardianEmailSchema,
    role: z.enum(["ADMIN", "PARENT"]),
  })
  .strict();

export const supabaseAuthUserSchema = z
  .object({
    email: guardianEmailSchema.optional(),
    id: z.string().uuid(),
  })
  .passthrough();

export const supabaseAuthSessionSchema = z
  .object({
    access_token: z.string().min(20).max(8192),
    expires_in: z
      .number()
      .int()
      .min(60)
      .max(60 * 60 * 24 * 31),
    refresh_token: z.string().min(20).max(8192),
    token_type: z.literal("bearer"),
    user: supabaseAuthUserSchema,
  })
  .passthrough();

export const productionAuthErrorSchema = z
  .object({
    error: z.string().optional(),
    error_code: z.string().optional(),
    error_description: z.string().optional(),
    msg: z.string().optional(),
  })
  .passthrough();

export const productionAuthResponseSchema = z
  .object({
    account: productionGuardianSessionAccountSchema.optional(),
    authenticated: z.boolean(),
    deviceSessionId: z.string().uuid().optional(),
    mode: z.enum(["local", "production"]).optional(),
    refreshAvailable: z.boolean().optional(),
  })
  .strict();

export type ProductionGuardianLogin = z.infer<typeof productionGuardianLoginSchema>;
export type ProductionGuardianPasswordUpdate = z.infer<
  typeof productionGuardianPasswordUpdateSchema
>;
export type ProductionGuardianSessionAccount = z.infer<
  typeof productionGuardianSessionAccountSchema
>;
export type SupabaseAuthSession = z.infer<typeof supabaseAuthSessionSchema>;
export type SupabaseAuthUser = z.infer<typeof supabaseAuthUserSchema>;
