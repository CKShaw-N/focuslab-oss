// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { createHash, randomBytes } from "node:crypto";

import type { NextResponse } from "next/server";

import {
  GuardianSecurityEventSeverity,
  GuardianSessionRevocationReason,
  type Prisma,
  type GuardianDeviceSession,
  type PrismaClient,
} from "@/generated/prisma/client";
import {
  guardianDeviceLabelSchema,
  guardianDeviceSessionCredentialSchema,
  guardianDeviceSessionIdSchema,
  guardianDeviceUserAgentSchema,
} from "@/schemas";
import { getPrismaClient } from "@/database/prisma-client";

export const GUARDIAN_DEVICE_SESSION_COOKIE = "focuslab_device_session";
export const GUARDIAN_DEVICE_SESSION_MAX_AGE_SECONDS = 60 * 60 * 24 * 30;

const SESSION_TOUCH_INTERVAL_MS = 5 * 60 * 1_000;

export interface GuardianDeviceDescriptor {
  readonly clientFingerprint: string;
  readonly deviceLabel: string;
}

export interface GuardianDeviceSessionRepository {
  create(input: {
    readonly clientFingerprint: string;
    readonly deviceLabel: string;
    readonly expiresAt: Date;
    readonly tokenHash: string;
    readonly userId: string;
  }): Promise<GuardianDeviceSession>;
  findActive(input: {
    readonly now: Date;
    readonly tokenHash: string;
    readonly userId: string;
  }): Promise<GuardianDeviceSession | null>;
  listForUser(userId: string): Promise<readonly GuardianDeviceSession[]>;
  renameOwned(input: {
    readonly deviceLabel: string;
    readonly now: Date;
    readonly sessionId: string;
    readonly userId: string;
  }): Promise<boolean>;
  revokeAllOwnedExcept(input: {
    readonly currentSessionId: string;
    readonly now: Date;
    readonly reason: GuardianSessionRevocationReason;
    readonly userId: string;
  }): Promise<number>;
  revokeByTokenHash(input: {
    readonly now: Date;
    readonly reason: GuardianSessionRevocationReason;
    readonly tokenHash: string;
  }): Promise<boolean>;
  revokeOwned(input: {
    readonly now: Date;
    readonly reason: GuardianSessionRevocationReason;
    readonly sessionId: string;
    readonly userId: string;
  }): Promise<boolean>;
  touch(sessionId: string, lastSeenAt: Date): Promise<void>;
}

export interface RegisteredGuardianDeviceSession {
  readonly credential: string;
  readonly session: GuardianDeviceSession;
}

export class PostgresqlGuardianDeviceSessionRepository implements GuardianDeviceSessionRepository {
  constructor(private readonly client: PrismaClient = getPrismaClient()) {}

  create(input: {
    readonly clientFingerprint: string;
    readonly deviceLabel: string;
    readonly expiresAt: Date;
    readonly tokenHash: string;
    readonly userId: string;
  }): Promise<GuardianDeviceSession> {
    return this.client.$transaction(async (transaction) => {
      const created = await transaction.guardianDeviceSession.create({ data: input });
      await this.createOperationLog(transaction, {
        action: "guardian-device-session-created",
        actorUserId: input.userId,
        entityId: created.id,
        metadata: { deviceLabel: created.deviceLabel },
        occurredAt: created.createdAt,
        securitySeverity: GuardianSecurityEventSeverity.WARNING,
        summary: "新的监护人设备登录",
      });
      return created;
    });
  }

  findActive(input: {
    readonly now: Date;
    readonly tokenHash: string;
    readonly userId: string;
  }): Promise<GuardianDeviceSession | null> {
    return this.client.guardianDeviceSession.findFirst({
      where: {
        expiresAt: { gt: input.now },
        revokedAt: null,
        tokenHash: input.tokenHash,
        userId: input.userId,
      },
    });
  }

  listForUser(userId: string): Promise<readonly GuardianDeviceSession[]> {
    return this.client.guardianDeviceSession.findMany({
      orderBy: { createdAt: "desc" },
      take: 20,
      where: { userId },
    });
  }

  async renameOwned(input: {
    readonly deviceLabel: string;
    readonly now: Date;
    readonly sessionId: string;
    readonly userId: string;
  }): Promise<boolean> {
    return this.client.$transaction(async (transaction) => {
      const current = await transaction.guardianDeviceSession.findFirst({
        where: {
          expiresAt: { gt: input.now },
          id: input.sessionId,
          revokedAt: null,
          userId: input.userId,
        },
      });
      if (current === null) return false;

      const result = await transaction.guardianDeviceSession.updateMany({
        data: { deviceLabel: input.deviceLabel },
        where: {
          expiresAt: { gt: input.now },
          id: input.sessionId,
          revokedAt: null,
          userId: input.userId,
        },
      });
      if (result.count !== 1) return false;

      await this.createOperationLog(transaction, {
        action: "guardian-device-renamed",
        actorUserId: input.userId,
        entityId: input.sessionId,
        metadata: { from: current.deviceLabel, to: input.deviceLabel },
        occurredAt: input.now,
        securitySeverity: GuardianSecurityEventSeverity.INFO,
        summary: "监护人重命名登录设备",
      });
      return true;
    });
  }

  async revokeAllOwnedExcept(input: {
    readonly currentSessionId: string;
    readonly now: Date;
    readonly reason: GuardianSessionRevocationReason;
    readonly userId: string;
  }): Promise<number> {
    return this.client.$transaction(async (transaction) => {
      const sessions = await transaction.guardianDeviceSession.findMany({
        select: { deviceLabel: true, id: true },
        where: {
          expiresAt: { gt: input.now },
          id: { not: input.currentSessionId },
          revokedAt: null,
          userId: input.userId,
        },
      });
      if (sessions.length === 0) return 0;

      let revokedCount = 0;
      for (const session of sessions) {
        const result = await transaction.guardianDeviceSession.updateMany({
          data: { revocationReason: input.reason, revokedAt: input.now },
          where: {
            expiresAt: { gt: input.now },
            id: session.id,
            revokedAt: null,
            userId: input.userId,
          },
        });
        if (result.count === 1) {
          await this.createOperationLog(transaction, {
            action: "guardian-device-session-revoked",
            actorUserId: input.userId,
            entityId: session.id,
            metadata: {
              deviceLabel: session.deviceLabel,
              reason: input.reason,
              scope: "other-active",
            },
            occurredAt: input.now,
            securitySeverity:
              input.reason === GuardianSessionRevocationReason.SECURITY
                ? GuardianSecurityEventSeverity.CRITICAL
                : GuardianSecurityEventSeverity.INFO,
            summary: "监护人退出其他登录设备",
          });
          revokedCount += 1;
        }
      }
      return revokedCount;
    });
  }

  async revokeByTokenHash(input: {
    readonly now: Date;
    readonly reason: GuardianSessionRevocationReason;
    readonly tokenHash: string;
  }): Promise<boolean> {
    const result = await this.client.guardianDeviceSession.updateMany({
      data: { revocationReason: input.reason, revokedAt: input.now },
      where: { revokedAt: null, tokenHash: input.tokenHash },
    });
    return result.count === 1;
  }

  async revokeOwned(input: {
    readonly now: Date;
    readonly reason: GuardianSessionRevocationReason;
    readonly sessionId: string;
    readonly userId: string;
  }): Promise<boolean> {
    return this.client.$transaction(async (transaction) => {
      const current = await transaction.guardianDeviceSession.findFirst({
        select: { deviceLabel: true },
        where: {
          expiresAt: { gt: input.now },
          id: input.sessionId,
          revokedAt: null,
          userId: input.userId,
        },
      });
      if (current === null) return false;

      const result = await transaction.guardianDeviceSession.updateMany({
        data: { revocationReason: input.reason, revokedAt: input.now },
        where: {
          expiresAt: { gt: input.now },
          id: input.sessionId,
          revokedAt: null,
          userId: input.userId,
        },
      });
      if (result.count !== 1) return false;

      await this.createOperationLog(transaction, {
        action: "guardian-device-session-revoked",
        actorUserId: input.userId,
        entityId: input.sessionId,
        metadata: {
          deviceLabel: current.deviceLabel,
          reason: input.reason,
          scope: "single",
        },
        occurredAt: input.now,
        securitySeverity:
          input.reason === GuardianSessionRevocationReason.SECURITY
            ? GuardianSecurityEventSeverity.CRITICAL
            : GuardianSecurityEventSeverity.INFO,
        summary: "监护人远程退出登录设备",
      });
      return true;
    });
  }

  async touch(sessionId: string, lastSeenAt: Date): Promise<void> {
    await this.client.guardianDeviceSession.updateMany({
      data: { lastSeenAt },
      where: { id: sessionId, lastSeenAt: { lt: lastSeenAt }, revokedAt: null },
    });
  }

  private async createOperationLog(
    transaction: Prisma.TransactionClient,
    input: {
      readonly action: string;
      readonly actorUserId: string;
      readonly entityId: string;
      readonly metadata: Prisma.InputJsonValue;
      readonly occurredAt: Date;
      readonly securitySeverity: GuardianSecurityEventSeverity;
      readonly summary: string;
    },
  ): Promise<void> {
    await transaction.operationLog.create({
      data: {
        action: input.action,
        actorUserId: input.actorUserId,
        entityId: input.entityId,
        entityType: "guardian-device-session",
        metadata: input.metadata,
        occurredAt: input.occurredAt,
        securitySeverity: input.securitySeverity,
        summary: input.summary,
      },
    });
  }
}

function sha256(value: string): string {
  return createHash("sha256").update(value, "utf8").digest("hex");
}

export function hashGuardianDeviceSessionCredential(credential: string): string | null {
  const parsed = guardianDeviceSessionCredentialSchema.safeParse(credential);
  return parsed.success ? sha256(parsed.data) : null;
}

function browserLabel(userAgent: string): string {
  const normalized = userAgent.toLowerCase();
  if (normalized.includes("edg/")) return "Edge";
  if (normalized.includes("firefox/")) return "Firefox";
  if (normalized.includes("chrome/")) return "Chrome";
  if (normalized.includes("safari/")) return "Safari";
  return "未知浏览器";
}

function platformLabel(userAgent: string): string {
  const normalized = userAgent.toLowerCase();
  if (normalized.includes("ipad")) return "iPad";
  if (normalized.includes("iphone")) return "iPhone";
  if (normalized.includes("android")) return "Android";
  if (normalized.includes("windows")) return "Windows";
  if (normalized.includes("mac os") || normalized.includes("macintosh")) return "macOS";
  if (normalized.includes("linux")) return "Linux";
  return "未知设备";
}

export function describeGuardianDevice(request: Request): GuardianDeviceDescriptor {
  const parsed = guardianDeviceUserAgentSchema.safeParse(request.headers.get("user-agent"));
  const userAgent = parsed.success ? parsed.data : "unknown";
  return {
    clientFingerprint: sha256(userAgent),
    deviceLabel: `${browserLabel(userAgent)} · ${platformLabel(userAgent)}`,
  };
}

export async function registerGuardianDeviceSession(
  userId: string,
  request: Request,
  repository: GuardianDeviceSessionRepository = new PostgresqlGuardianDeviceSessionRepository(),
  now: Date = new Date(),
): Promise<RegisteredGuardianDeviceSession | null> {
  const parsedUserId = guardianDeviceSessionIdSchema.safeParse(userId);
  if (!parsedUserId.success) return null;
  const credential = randomBytes(32).toString("base64url");
  const tokenHash = hashGuardianDeviceSessionCredential(credential);
  if (!tokenHash) return null;
  const descriptor = describeGuardianDevice(request);
  const expiresAt = new Date(now.getTime() + GUARDIAN_DEVICE_SESSION_MAX_AGE_SECONDS * 1_000);
  const session = await repository.create({
    ...descriptor,
    expiresAt,
    tokenHash,
    userId: parsedUserId.data,
  });
  return { credential, session };
}

export async function authorizeGuardianDeviceSession(
  userId: string,
  credential: string | undefined,
  repository: GuardianDeviceSessionRepository = new PostgresqlGuardianDeviceSessionRepository(),
  now: Date = new Date(),
): Promise<GuardianDeviceSession | null> {
  const parsedUserId = guardianDeviceSessionIdSchema.safeParse(userId);
  const tokenHash = credential ? hashGuardianDeviceSessionCredential(credential) : null;
  if (!parsedUserId.success || !tokenHash) return null;
  const session = await repository.findActive({ now, tokenHash, userId: parsedUserId.data });
  if (!session) return null;
  if (now.getTime() - session.lastSeenAt.getTime() >= SESSION_TOUCH_INTERVAL_MS) {
    await repository.touch(session.id, now);
    return { ...session, lastSeenAt: now };
  }
  return session;
}

export async function revokeGuardianDeviceSessionByCredential(
  credential: string | undefined,
  reason: GuardianSessionRevocationReason,
  repository: GuardianDeviceSessionRepository = new PostgresqlGuardianDeviceSessionRepository(),
  now: Date = new Date(),
): Promise<boolean> {
  const tokenHash = credential ? hashGuardianDeviceSessionCredential(credential) : null;
  if (!tokenHash) return false;
  return repository.revokeByTokenHash({ now, reason, tokenHash });
}

export async function revokeRemoteGuardianDeviceSession(
  userId: string,
  currentSessionId: string,
  targetSessionId: string,
  repository: GuardianDeviceSessionRepository = new PostgresqlGuardianDeviceSessionRepository(),
  now: Date = new Date(),
): Promise<"current-session" | "not-found" | "revoked"> {
  const parsedUserId = guardianDeviceSessionIdSchema.safeParse(userId);
  const parsedCurrent = guardianDeviceSessionIdSchema.safeParse(currentSessionId);
  const parsedTarget = guardianDeviceSessionIdSchema.safeParse(targetSessionId);
  if (!parsedUserId.success || !parsedCurrent.success || !parsedTarget.success) return "not-found";
  if (parsedCurrent.data === parsedTarget.data) return "current-session";
  const revoked = await repository.revokeOwned({
    now,
    reason: GuardianSessionRevocationReason.REMOTE,
    sessionId: parsedTarget.data,
    userId: parsedUserId.data,
  });
  return revoked ? "revoked" : "not-found";
}

export async function renameGuardianDeviceSession(
  userId: string,
  targetSessionId: string,
  deviceLabel: string,
  repository: GuardianDeviceSessionRepository = new PostgresqlGuardianDeviceSessionRepository(),
  now: Date = new Date(),
): Promise<"not-found" | "renamed"> {
  const parsedUserId = guardianDeviceSessionIdSchema.safeParse(userId);
  const parsedTarget = guardianDeviceSessionIdSchema.safeParse(targetSessionId);
  const parsedLabel = guardianDeviceLabelSchema.safeParse(deviceLabel);
  if (!parsedUserId.success || !parsedTarget.success || !parsedLabel.success) return "not-found";
  const renamed = await repository.renameOwned({
    deviceLabel: parsedLabel.data,
    now,
    sessionId: parsedTarget.data,
    userId: parsedUserId.data,
  });
  return renamed ? "renamed" : "not-found";
}

export async function revokeAllOtherGuardianDeviceSessions(
  userId: string,
  currentSessionId: string,
  repository: GuardianDeviceSessionRepository = new PostgresqlGuardianDeviceSessionRepository(),
  now: Date = new Date(),
): Promise<number> {
  const parsedUserId = guardianDeviceSessionIdSchema.safeParse(userId);
  const parsedCurrent = guardianDeviceSessionIdSchema.safeParse(currentSessionId);
  if (!parsedUserId.success || !parsedCurrent.success) return 0;
  return repository.revokeAllOwnedExcept({
    currentSessionId: parsedCurrent.data,
    now,
    reason: GuardianSessionRevocationReason.REMOTE,
    userId: parsedUserId.data,
  });
}

function deviceCookieOptions(maxAge: number) {
  return {
    httpOnly: true,
    maxAge,
    path: "/",
    sameSite: "strict" as const,
    secure: process.env.NODE_ENV === "production",
  };
}

export function setGuardianDeviceSessionCookie(response: NextResponse, credential: string): void {
  const parsed = guardianDeviceSessionCredentialSchema.safeParse(credential);
  if (!parsed.success) throw new Error("Invalid guardian device session credential");
  response.cookies.set(
    GUARDIAN_DEVICE_SESSION_COOKIE,
    parsed.data,
    deviceCookieOptions(GUARDIAN_DEVICE_SESSION_MAX_AGE_SECONDS),
  );
}

export function clearGuardianDeviceSessionCookie(response: NextResponse): void {
  response.cookies.set(GUARDIAN_DEVICE_SESSION_COOKIE, "", deviceCookieOptions(0));
}
