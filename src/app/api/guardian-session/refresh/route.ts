// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { cookies } from "next/headers";

import { secureJson } from "@/lib/http-security";
import { productionAuthTokenSchema } from "@/schemas";
import {
  authorizeGuardianDeviceSession,
  clearGuardianDeviceSessionCookie,
  GUARDIAN_DEVICE_SESSION_COOKIE,
} from "@/services/identity/guardian-device-session";
import {
  clearProductionGuardianSessionCookies,
  PRODUCTION_GUARDIAN_REFRESH_COOKIE,
  refreshAuthorizedSupabaseGuardian,
  setProductionGuardianSessionCookies,
} from "@/services/identity/production-guardian-session";

export async function POST() {
  const cookieStore = await cookies();
  const refreshToken = productionAuthTokenSchema.safeParse(
    cookieStore.get(PRODUCTION_GUARDIAN_REFRESH_COOKIE)?.value,
  );
  const deviceCredential = cookieStore.get(GUARDIAN_DEVICE_SESSION_COOKIE)?.value;
  if (!refreshToken.success) {
    return secureJson({ error: "当前正式会话不能续期" }, { status: 401 });
  }

  const refreshed = await refreshAuthorizedSupabaseGuardian(refreshToken.data);
  if (!refreshed) {
    const response = secureJson({ error: "会话已失效，请重新登录" }, { status: 401 });
    clearProductionGuardianSessionCookies(response);
    clearGuardianDeviceSessionCookie(response);
    return response;
  }

  const deviceSession = await authorizeGuardianDeviceSession(
    refreshed.identity.account.id,
    deviceCredential,
  );
  if (!deviceSession) {
    const response = secureJson({ error: "设备会话已退出，请重新登录" }, { status: 401 });
    clearProductionGuardianSessionCookies(response);
    clearGuardianDeviceSessionCookie(response);
    return response;
  }

  const response = secureJson({
    account: {
      email: refreshed.identity.email,
      role: refreshed.identity.account.role,
    },
    authenticated: true,
    deviceSessionId: deviceSession.id,
    mode: "production" as const,
    refreshAvailable: true,
  });
  setProductionGuardianSessionCookies(response, refreshed.session);
  return response;
}
