// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

export const guardianSecurityEventActionSchema = z.enum([
  "guardian-device-session-created",
  "guardian-device-renamed",
  "guardian-device-session-revoked",
]);

export const guardianSecurityEventSeveritySchema = z.enum(["info", "warning", "critical"]);
export const guardianSecurityEventViewSchema = z.enum(["active", "archived"]);
export const guardianSecurityEventIdSchema = z.string().uuid();

export const guardianSecurityEventListQuerySchema = z
  .object({
    page: z.coerce.number().int().min(1).max(10_000).default(1),
    pageSize: z.coerce.number().int().min(1).max(10).default(5),
    view: guardianSecurityEventViewSchema.default("active"),
  })
  .strict();

export const guardianSecurityNotificationPreferenceSchema = z
  .object({ minimumSeverity: guardianSecurityEventSeveritySchema })
  .strict();

export const guardianSecurityEventSummarySchema = z
  .object({
    acknowledgedAt: z.iso.datetime().nullable(),
    action: guardianSecurityEventActionSchema,
    archivedAt: z.iso.datetime().nullable(),
    description: z.string().min(1).max(240),
    id: guardianSecurityEventIdSchema,
    occurredAt: z.iso.datetime(),
    severity: guardianSecurityEventSeveritySchema,
    title: z.string().min(1).max(80),
  })
  .strict();

export const guardianSecurityEventListResponseSchema = z
  .object({
    events: z.array(guardianSecurityEventSummarySchema).max(10),
    page: z.number().int().positive(),
    pageSize: z.number().int().min(1).max(10),
    preference: guardianSecurityNotificationPreferenceSchema,
    totalCount: z.number().int().nonnegative(),
    totalPages: z.number().int().positive(),
    unreadCount: z.number().int().nonnegative(),
    view: guardianSecurityEventViewSchema,
  })
  .strict();

export const guardianSecurityEventAcknowledgeRequestSchema = z.union([
  z.object({ eventId: guardianSecurityEventIdSchema }).strict(),
  z.object({ scope: z.literal("all") }).strict(),
]);

export const guardianSecurityEventArchiveRequestSchema = z.union([
  z.object({ archiveEventId: guardianSecurityEventIdSchema }).strict(),
  z.object({ restoreEventId: guardianSecurityEventIdSchema }).strict(),
]);

export const guardianSecurityEventMutationRequestSchema = z.union([
  guardianSecurityEventAcknowledgeRequestSchema,
  guardianSecurityEventArchiveRequestSchema,
]);

export const guardianSecurityEventAcknowledgeResponseSchema = z
  .object({ acknowledgedCount: z.number().int().nonnegative() })
  .strict();

export const guardianSecurityEventArchiveResponseSchema = z
  .object({
    affectedCount: z.number().int().nonnegative(),
    operation: z.enum(["archive", "restore"]),
  })
  .strict();

export type GuardianSecurityEventListQuery = z.infer<typeof guardianSecurityEventListQuerySchema>;
export type GuardianSecurityEventListResponse = z.infer<
  typeof guardianSecurityEventListResponseSchema
>;
export type GuardianSecurityEventSeverity = z.infer<typeof guardianSecurityEventSeveritySchema>;
export type GuardianSecurityEventSummary = z.infer<typeof guardianSecurityEventSummarySchema>;
export type GuardianSecurityEventView = z.infer<typeof guardianSecurityEventViewSchema>;
export type GuardianSecurityNotificationPreference = z.infer<
  typeof guardianSecurityNotificationPreferenceSchema
>;
