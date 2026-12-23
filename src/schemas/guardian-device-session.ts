// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

export const guardianDeviceSessionCredentialSchema = z.string().regex(/^[A-Za-z0-9_-]{43}$/u);

export const guardianDeviceSessionIdSchema = z.string().uuid();

export const guardianDeviceUserAgentSchema = z.string().trim().min(1).max(512);

export const guardianDeviceSessionStatusSchema = z.enum(["ACTIVE", "EXPIRED", "REVOKED"]);

export const guardianDeviceLabelSchema = z
  .string()
  .trim()
  .min(1, "请输入设备名称")
  .max(40, "设备名称不能超过 40 个字符")
  .refine((value) => !/[\p{Cc}\p{Cf}]/u.test(value), "设备名称包含不支持的字符");

export const guardianDeviceSessionRevokeRequestSchema = z.union([
  z.object({ sessionId: guardianDeviceSessionIdSchema }).strict(),
  z.object({ scope: z.literal("other-active") }).strict(),
]);

export const guardianDeviceSessionRenameRequestSchema = z
  .object({
    deviceLabel: guardianDeviceLabelSchema,
    sessionId: guardianDeviceSessionIdSchema,
  })
  .strict();

export const guardianDeviceSessionRenameResponseSchema = z
  .object({
    deviceLabel: guardianDeviceLabelSchema,
    renamed: z.literal(true),
    sessionId: guardianDeviceSessionIdSchema,
  })
  .strict();

export const guardianDeviceSessionRevokeOthersResponseSchema = z
  .object({ revokedCount: z.number().int().nonnegative() })
  .strict();

export const guardianDeviceSessionSummarySchema = z
  .object({
    createdAt: z.iso.datetime(),
    current: z.boolean(),
    deviceLabel: z.string().min(1).max(120),
    expiresAt: z.iso.datetime(),
    id: guardianDeviceSessionIdSchema,
    lastSeenAt: z.iso.datetime(),
    revocationReason: z.enum(["LOGOUT", "REMOTE", "SECURITY"]).nullable(),
    revokedAt: z.iso.datetime().nullable(),
    status: guardianDeviceSessionStatusSchema,
  })
  .strict();

export const guardianDeviceSessionListResponseSchema = z
  .object({
    currentSessionId: guardianDeviceSessionIdSchema,
    sessions: z.array(guardianDeviceSessionSummarySchema).max(20),
  })
  .strict();

export type GuardianDeviceSessionListResponse = z.infer<
  typeof guardianDeviceSessionListResponseSchema
>;
export type GuardianDeviceSessionSummary = z.infer<typeof guardianDeviceSessionSummarySchema>;
