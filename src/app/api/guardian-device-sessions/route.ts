// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { cookies } from "next/headers";
import type { GuardianDeviceSession } from "@/generated/prisma/client";

import { readValidatedJson, secureJson } from "@/lib/http-security";
import {
  guardianDeviceSessionCredentialSchema,
  guardianDeviceSessionRenameRequestSchema,
  guardianDeviceSessionRevokeRequestSchema,
  productionAuthTokenSchema,
  type GuardianDeviceSessionSummary,
} from "@/schemas";
import {
  clearGuardianDeviceSessionCookie,
  GUARDIAN_DEVICE_SESSION_COOKIE,
  PostgresqlGuardianDeviceSessionRepository,
  renameGuardianDeviceSession,
  revokeAllOtherGuardianDeviceSessions,
  revokeRemoteGuardianDeviceSession,
} from "@/services/identity/guardian-device-session";
import {
  clearProductionGuardianSessionCookies,
  getAuthorizedProductionGuardianSession,
  PRODUCTION_GUARDIAN_ACCESS_COOKIE,
} from "@/services/identity/production-guardian-session";

interface AuthorizedDeviceRequest {
  readonly currentSessionId: string;
  readonly userId: string;
}

async function authorizeRequest(): Promise<AuthorizedDeviceRequest | null> {
  const cookieStore = await cookies();
  const accessToken = productionAuthTokenSchema.safeParse(
    cookieStore.get(PRODUCTION_GUARDIAN_ACCESS_COOKIE)?.value,
  );
  const deviceCredential = guardianDeviceSessionCredentialSchema.safeParse(
    cookieStore.get(GUARDIAN_DEVICE_SESSION_COOKIE)?.value,
  );
  if (!accessToken.success || !deviceCredential.success) return null;
  const authorized = await getAuthorizedProductionGuardianSession(
    accessToken.data,
    deviceCredential.data,
  );
  return authorized
    ? {
        currentSessionId: authorized.deviceSession.id,
        userId: authorized.identity.account.id,
      }
    : null;
}

function unauthorizedResponse() {
  const response = secureJson({ error: "设备会话已失效，请重新登录" }, { status: 401 });
  clearProductionGuardianSessionCookies(response);
  clearGuardianDeviceSessionCookie(response);
  return response;
}

function toSummary(
  session: GuardianDeviceSession,
  currentSessionId: string,
  now: Date,
): GuardianDeviceSessionSummary {
  const status = session.revokedAt
    ? ("REVOKED" as const)
    : session.expiresAt <= now
      ? ("EXPIRED" as const)
      : ("ACTIVE" as const);
  return {
    createdAt: session.createdAt.toISOString(),
    current: session.id === currentSessionId,
    deviceLabel: session.deviceLabel,
    expiresAt: session.expiresAt.toISOString(),
    id: session.id,
    lastSeenAt: session.lastSeenAt.toISOString(),
    revocationReason: session.revocationReason,
    revokedAt: session.revokedAt?.toISOString() ?? null,
    status,
  };
}

export async function GET() {
  const authorized = await authorizeRequest();
  if (!authorized) return unauthorizedResponse();
  const repository = new PostgresqlGuardianDeviceSessionRepository();
  const now = new Date();
  const sessions = await repository.listForUser(authorized.userId);
  return secureJson({
    currentSessionId: authorized.currentSessionId,
    sessions: sessions.map((session) => toSummary(session, authorized.currentSessionId, now)),
  });
}

export async function DELETE(request: Request) {
  const authorized = await authorizeRequest();
  if (!authorized) return unauthorizedResponse();
  const parsed = await readValidatedJson(request, guardianDeviceSessionRevokeRequestSchema, 512);
  if (!parsed.success) return secureJson({ error: parsed.error }, { status: parsed.status });
  if ("scope" in parsed.data) {
    const revokedCount = await revokeAllOtherGuardianDeviceSessions(
      authorized.userId,
      authorized.currentSessionId,
    );
    return secureJson({ revokedCount });
  }
  const outcome = await revokeRemoteGuardianDeviceSession(
    authorized.userId,
    authorized.currentSessionId,
    parsed.data.sessionId,
  );
  if (outcome === "current-session") {
    return secureJson({ error: "当前设备请使用退出当前会话" }, { status: 409 });
  }
  if (outcome === "not-found") {
    return secureJson({ error: "该设备会话不存在或已经退出" }, { status: 404 });
  }
  return secureJson({ revoked: true });
}

export async function PATCH(request: Request) {
  const authorized = await authorizeRequest();
  if (!authorized) return unauthorizedResponse();
  const parsed = await readValidatedJson(request, guardianDeviceSessionRenameRequestSchema, 512);
  if (!parsed.success) return secureJson({ error: parsed.error }, { status: parsed.status });
  const outcome = await renameGuardianDeviceSession(
    authorized.userId,
    parsed.data.sessionId,
    parsed.data.deviceLabel,
  );
  if (outcome === "not-found") {
    return secureJson({ error: "该设备会话不存在、已经退出或不属于当前账户" }, { status: 404 });
  }
  return secureJson({
    deviceLabel: parsed.data.deviceLabel,
    renamed: true,
    sessionId: parsed.data.sessionId,
  });
}
