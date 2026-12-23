// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { z } from "zod";

import { getPrismaClient } from "@/database/prisma-client";
import {
  GuardianSecurityEventSeverity as DatabaseSecurityEventSeverity,
  type Prisma,
  type PrismaClient,
} from "@/generated/prisma/client";
import {
  guardianDeviceSessionIdSchema,
  guardianSecurityEventActionSchema,
  guardianSecurityEventIdSchema,
  guardianSecurityEventListQuerySchema,
  guardianSecurityEventSeveritySchema,
  guardianSecurityNotificationPreferenceSchema,
  type GuardianSecurityEventListQuery,
  type GuardianSecurityEventSeverity,
  type GuardianSecurityEventSummary,
  type GuardianSecurityNotificationPreference,
} from "@/schemas";

const DEFAULT_QUERY: GuardianSecurityEventListQuery = {
  page: 1,
  pageSize: 5,
  view: "active",
};
const securityEventActions = guardianSecurityEventActionSchema.options;
const securityEventMetadataSchema = z.looseObject({
  deviceLabel: z.string().trim().min(1).max(120).optional(),
  from: z.string().trim().min(1).max(120).optional(),
  reason: z.enum(["LOGOUT", "REMOTE", "SECURITY"]).optional(),
  to: z.string().trim().min(1).max(120).optional(),
});

export interface GuardianSecurityEventRecord {
  readonly acknowledgedAt: Date | null;
  readonly action: string;
  readonly archivedAt: Date | null;
  readonly id: string;
  readonly metadata: unknown;
  readonly occurredAt: Date;
  readonly securitySeverity: string | null;
}

export interface GuardianSecurityEventPage {
  readonly records: readonly GuardianSecurityEventRecord[];
  readonly totalCount: number;
  readonly unreadCount: number;
}

export interface GuardianSecurityEventRepository {
  acknowledgeAllOwned(userId: string, acknowledgedAt: Date): Promise<number>;
  acknowledgeOwned(eventId: string, userId: string, acknowledgedAt: Date): Promise<boolean>;
  archiveOwned(eventId: string, userId: string, archivedAt: Date): Promise<boolean>;
  getPreference(userId: string): Promise<GuardianSecurityNotificationPreference>;
  listOwned(
    userId: string,
    query: {
      readonly archived: boolean;
      readonly page: number;
      readonly pageSize: number;
      readonly severities: readonly GuardianSecurityEventSeverity[];
    },
  ): Promise<GuardianSecurityEventPage>;
  restoreOwned(eventId: string, userId: string): Promise<boolean>;
  savePreference(
    userId: string,
    preference: GuardianSecurityNotificationPreference,
  ): Promise<GuardianSecurityNotificationPreference>;
}

const severityToDatabase = {
  critical: DatabaseSecurityEventSeverity.CRITICAL,
  info: DatabaseSecurityEventSeverity.INFO,
  warning: DatabaseSecurityEventSeverity.WARNING,
} as const;

function ownedEventWhere(userId: string): Prisma.OperationLogWhereInput {
  return {
    action: { in: [...securityEventActions] },
    actorUserId: userId,
    entityType: "guardian-device-session",
  };
}

export class PostgresqlGuardianSecurityEventRepository implements GuardianSecurityEventRepository {
  constructor(private readonly client: PrismaClient = getPrismaClient()) {}

  async acknowledgeAllOwned(userId: string, acknowledgedAt: Date): Promise<number> {
    const result = await this.client.operationLog.updateMany({
      data: { acknowledgedAt },
      where: { ...ownedEventWhere(userId), acknowledgedAt: null, archivedAt: null },
    });
    return result.count;
  }

  async acknowledgeOwned(eventId: string, userId: string, acknowledgedAt: Date): Promise<boolean> {
    const result = await this.client.operationLog.updateMany({
      data: { acknowledgedAt },
      where: {
        ...ownedEventWhere(userId),
        acknowledgedAt: null,
        archivedAt: null,
        id: eventId,
      },
    });
    return result.count === 1;
  }

  archiveOwned(eventId: string, userId: string, archivedAt: Date): Promise<boolean> {
    return this.client.$transaction(async (transaction) => {
      const current = await transaction.operationLog.findFirst({
        select: { acknowledgedAt: true },
        where: { ...ownedEventWhere(userId), archivedAt: null, id: eventId },
      });
      if (!current) return false;
      const result = await transaction.operationLog.updateMany({
        data: {
          acknowledgedAt: current.acknowledgedAt ?? archivedAt,
          archivedAt,
        },
        where: { ...ownedEventWhere(userId), archivedAt: null, id: eventId },
      });
      return result.count === 1;
    });
  }

  async getPreference(userId: string): Promise<GuardianSecurityNotificationPreference> {
    const stored = await this.client.guardianSecurityNotificationPreference.findUnique({
      select: { minimumSeverity: true },
      where: { userId },
    });
    return {
      minimumSeverity: stored
        ? (stored.minimumSeverity.toLowerCase() as GuardianSecurityEventSeverity)
        : "info",
    };
  }

  async listOwned(
    userId: string,
    query: {
      readonly archived: boolean;
      readonly page: number;
      readonly pageSize: number;
      readonly severities: readonly GuardianSecurityEventSeverity[];
    },
  ): Promise<GuardianSecurityEventPage> {
    const severityValues = query.severities.map((severity) => severityToDatabase[severity]);
    const where: Prisma.OperationLogWhereInput = {
      ...ownedEventWhere(userId),
      archivedAt: query.archived ? { not: null } : null,
      securitySeverity: { in: severityValues },
    };
    const unreadWhere: Prisma.OperationLogWhereInput = {
      ...ownedEventWhere(userId),
      acknowledgedAt: null,
      archivedAt: null,
      securitySeverity: { in: severityValues },
    };
    const [records, totalCount, unreadCount] = await this.client.$transaction([
      this.client.operationLog.findMany({
        orderBy: [{ occurredAt: "desc" }, { id: "desc" }],
        select: {
          acknowledgedAt: true,
          action: true,
          archivedAt: true,
          id: true,
          metadata: true,
          occurredAt: true,
          securitySeverity: true,
        },
        skip: (query.page - 1) * query.pageSize,
        take: query.pageSize,
        where,
      }),
      this.client.operationLog.count({ where }),
      this.client.operationLog.count({ where: unreadWhere }),
    ]);
    return { records, totalCount, unreadCount };
  }

  async restoreOwned(eventId: string, userId: string): Promise<boolean> {
    const result = await this.client.operationLog.updateMany({
      data: { archivedAt: null },
      where: { ...ownedEventWhere(userId), archivedAt: { not: null }, id: eventId },
    });
    return result.count === 1;
  }

  async savePreference(
    userId: string,
    preference: GuardianSecurityNotificationPreference,
  ): Promise<GuardianSecurityNotificationPreference> {
    const saved = await this.client.guardianSecurityNotificationPreference.upsert({
      create: { minimumSeverity: severityToDatabase[preference.minimumSeverity], userId },
      select: { minimumSeverity: true },
      update: { minimumSeverity: severityToDatabase[preference.minimumSeverity] },
      where: { userId },
    });
    return {
      minimumSeverity: saved.minimumSeverity.toLowerCase() as GuardianSecurityEventSeverity,
    };
  }
}

function metadataLabel(metadata: unknown, key: "deviceLabel" | "from" | "to"): string | null {
  const parsed = securityEventMetadataSchema.safeParse(metadata);
  return parsed.success ? (parsed.data[key] ?? null) : null;
}

function recordSeverity(record: GuardianSecurityEventRecord): GuardianSecurityEventSeverity | null {
  const parsed = guardianSecurityEventSeveritySchema.safeParse(
    record.securitySeverity?.toLowerCase(),
  );
  return parsed.success ? parsed.data : null;
}

function toSummary(record: GuardianSecurityEventRecord): GuardianSecurityEventSummary | null {
  const action = guardianSecurityEventActionSchema.safeParse(record.action);
  const severity = recordSeverity(record);
  if (!action.success || !severity) return null;

  const common = {
    acknowledgedAt: record.acknowledgedAt?.toISOString() ?? null,
    action: action.data,
    archivedAt: record.archivedAt?.toISOString() ?? null,
    id: record.id,
    occurredAt: record.occurredAt.toISOString(),
    severity,
  };
  if (action.data === "guardian-device-session-created") {
    const label = metadataLabel(record.metadata, "deviceLabel") ?? "一个新设备";
    return {
      ...common,
      description: `${label} 已建立新的监护人登录会话。`,
      title: "新设备登录",
    };
  }
  if (action.data === "guardian-device-renamed") {
    const from = metadataLabel(record.metadata, "from") ?? "登录设备";
    const to = metadataLabel(record.metadata, "to") ?? "新的设备名称";
    return {
      ...common,
      description: `“${from}”已重命名为“${to}”。`,
      title: "设备名称已更新",
    };
  }
  const label = metadataLabel(record.metadata, "deviceLabel") ?? "登录设备";
  return {
    ...common,
    description: `${label} 已被远程退出，历史记录仍然保留。`,
    title: severity === "critical" ? "设备因安全原因退出" : "设备已退出",
  };
}

function severitiesAtOrAbove(
  minimumSeverity: GuardianSecurityEventSeverity,
): readonly GuardianSecurityEventSeverity[] {
  if (minimumSeverity === "critical") return ["critical"];
  if (minimumSeverity === "warning") return ["warning", "critical"];
  return ["info", "warning", "critical"];
}

export async function listGuardianSecurityEvents(
  userId: string,
  repository: GuardianSecurityEventRepository = new PostgresqlGuardianSecurityEventRepository(),
  query: GuardianSecurityEventListQuery = DEFAULT_QUERY,
): Promise<{
  readonly events: readonly GuardianSecurityEventSummary[];
  readonly page: number;
  readonly pageSize: number;
  readonly preference: GuardianSecurityNotificationPreference;
  readonly totalCount: number;
  readonly totalPages: number;
  readonly unreadCount: number;
  readonly view: GuardianSecurityEventListQuery["view"];
}> {
  const parsedUserId = guardianDeviceSessionIdSchema.safeParse(userId);
  const parsedQuery = guardianSecurityEventListQuerySchema.safeParse(query);
  if (!parsedUserId.success || !parsedQuery.success) {
    return {
      events: [],
      page: 1,
      pageSize: DEFAULT_QUERY.pageSize,
      preference: { minimumSeverity: "info" },
      totalCount: 0,
      totalPages: 1,
      unreadCount: 0,
      view: "active",
    };
  }
  const preference = await repository.getPreference(parsedUserId.data);
  const page = await repository.listOwned(parsedUserId.data, {
    archived: parsedQuery.data.view === "archived",
    page: parsedQuery.data.page,
    pageSize: parsedQuery.data.pageSize,
    severities: severitiesAtOrAbove(preference.minimumSeverity),
  });
  const events = page.records.flatMap((record) => {
    const summary = toSummary(record);
    return summary ? [summary] : [];
  });
  return {
    events,
    page: parsedQuery.data.page,
    pageSize: parsedQuery.data.pageSize,
    preference,
    totalCount: page.totalCount,
    totalPages: Math.max(1, Math.ceil(page.totalCount / parsedQuery.data.pageSize)),
    unreadCount: page.unreadCount,
    view: parsedQuery.data.view,
  };
}

export async function acknowledgeGuardianSecurityEvents(
  userId: string,
  target: { readonly eventId: string } | { readonly scope: "all" },
  repository: GuardianSecurityEventRepository = new PostgresqlGuardianSecurityEventRepository(),
  now: Date = new Date(),
): Promise<number> {
  const parsedUserId = guardianDeviceSessionIdSchema.safeParse(userId);
  if (!parsedUserId.success) return 0;
  if ("scope" in target) return repository.acknowledgeAllOwned(parsedUserId.data, now);
  const parsedEventId = guardianSecurityEventIdSchema.safeParse(target.eventId);
  if (!parsedEventId.success) return 0;
  return (await repository.acknowledgeOwned(parsedEventId.data, parsedUserId.data, now)) ? 1 : 0;
}

export async function archiveGuardianSecurityEvent(
  userId: string,
  eventId: string,
  repository: GuardianSecurityEventRepository = new PostgresqlGuardianSecurityEventRepository(),
  now: Date = new Date(),
): Promise<boolean> {
  const parsedUserId = guardianDeviceSessionIdSchema.safeParse(userId);
  const parsedEventId = guardianSecurityEventIdSchema.safeParse(eventId);
  if (!parsedUserId.success || !parsedEventId.success) return false;
  return repository.archiveOwned(parsedEventId.data, parsedUserId.data, now);
}

export async function restoreGuardianSecurityEvent(
  userId: string,
  eventId: string,
  repository: GuardianSecurityEventRepository = new PostgresqlGuardianSecurityEventRepository(),
): Promise<boolean> {
  const parsedUserId = guardianDeviceSessionIdSchema.safeParse(userId);
  const parsedEventId = guardianSecurityEventIdSchema.safeParse(eventId);
  if (!parsedUserId.success || !parsedEventId.success) return false;
  return repository.restoreOwned(parsedEventId.data, parsedUserId.data);
}

export async function updateGuardianSecurityNotificationPreference(
  userId: string,
  input: GuardianSecurityNotificationPreference,
  repository: GuardianSecurityEventRepository = new PostgresqlGuardianSecurityEventRepository(),
): Promise<GuardianSecurityNotificationPreference | null> {
  const parsedUserId = guardianDeviceSessionIdSchema.safeParse(userId);
  const parsedPreference = guardianSecurityNotificationPreferenceSchema.safeParse(input);
  if (!parsedUserId.success || !parsedPreference.success) return null;
  return repository.savePreference(parsedUserId.data, parsedPreference.data);
}
