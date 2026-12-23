// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { cookies } from "next/headers";

import { readValidatedJson, secureJson } from "@/lib/http-security";
import {
  guardianDeviceSessionCredentialSchema,
  guardianSecurityEventListQuerySchema,
  guardianSecurityEventMutationRequestSchema,
  guardianSecurityNotificationPreferenceSchema,
  productionAuthTokenSchema,
} from "@/schemas";
import {
  clearGuardianDeviceSessionCookie,
  GUARDIAN_DEVICE_SESSION_COOKIE,
} from "@/services/identity/guardian-device-session";
import {
  acknowledgeGuardianSecurityEvents,
  archiveGuardianSecurityEvent,
  listGuardianSecurityEvents,
  restoreGuardianSecurityEvent,
  updateGuardianSecurityNotificationPreference,
} from "@/services/identity/guardian-security-event";
import {
  clearProductionGuardianSessionCookies,
  getAuthorizedProductionGuardianSession,
  PRODUCTION_GUARDIAN_ACCESS_COOKIE,
} from "@/services/identity/production-guardian-session";

async function authorizeRequest(): Promise<string | null> {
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
  return authorized?.identity.account.id ?? null;
}

function unauthorizedResponse() {
  const response = secureJson({ error: "设备会话已失效，请重新登录" }, { status: 401 });
  clearProductionGuardianSessionCookies(response);
  clearGuardianDeviceSessionCookie(response);
  return response;
}

export async function GET(request: Request) {
  const userId = await authorizeRequest();
  if (!userId) return unauthorizedResponse();
  const url = new URL(request.url);
  const parsedQuery = guardianSecurityEventListQuerySchema.safeParse(
    Object.fromEntries(url.searchParams.entries()),
  );
  if (!parsedQuery.success) return secureJson({ error: "安全动态查询参数无效" }, { status: 400 });
  return secureJson(await listGuardianSecurityEvents(userId, undefined, parsedQuery.data));
}

export async function PATCH(request: Request) {
  const userId = await authorizeRequest();
  if (!userId) return unauthorizedResponse();
  const parsed = await readValidatedJson(request, guardianSecurityEventMutationRequestSchema, 256);
  if (!parsed.success) return secureJson({ error: parsed.error }, { status: parsed.status });
  if ("eventId" in parsed.data || "scope" in parsed.data) {
    const acknowledgedCount = await acknowledgeGuardianSecurityEvents(userId, parsed.data);
    return secureJson({ acknowledgedCount });
  }
  if ("archiveEventId" in parsed.data) {
    const archived = await archiveGuardianSecurityEvent(userId, parsed.data.archiveEventId);
    return secureJson({ affectedCount: archived ? 1 : 0, operation: "archive" });
  }
  const restored = await restoreGuardianSecurityEvent(userId, parsed.data.restoreEventId);
  return secureJson({ affectedCount: restored ? 1 : 0, operation: "restore" });
}

export async function PUT(request: Request) {
  const userId = await authorizeRequest();
  if (!userId) return unauthorizedResponse();
  const parsed = await readValidatedJson(
    request,
    guardianSecurityNotificationPreferenceSchema,
    128,
  );
  if (!parsed.success) return secureJson({ error: parsed.error }, { status: parsed.status });
  const preference = await updateGuardianSecurityNotificationPreference(userId, parsed.data);
  if (!preference) return secureJson({ error: "通知偏好保存失败" }, { status: 400 });
  return secureJson(preference);
}
