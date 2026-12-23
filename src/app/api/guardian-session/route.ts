// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { cookies } from "next/headers";
import { GuardianSessionRevocationReason } from "@/generated/prisma/client";

import { readValidatedJson, secureJson } from "@/lib/http-security";
import {
  guardianClientKeySchema,
  guardianLoginRequestSchema,
  productionAuthTokenSchema,
} from "@/schemas";
import {
  createGuardianSessionToken,
  GUARDIAN_SESSION_COOKIE,
  GUARDIAN_SESSION_MAX_AGE_SECONDS,
  isGuardianAuthenticated,
  isLocalGuardianLoginEnabled,
  readGuardianSessionConfiguration,
  verifyGuardianPassword,
} from "@/services/identity/guardian-session";
import {
  clearGuardianDeviceSessionCookie,
  GUARDIAN_DEVICE_SESSION_COOKIE,
  registerGuardianDeviceSession,
  revokeGuardianDeviceSessionByCredential,
  setGuardianDeviceSessionCookie,
  authorizeGuardianDeviceSession,
} from "@/services/identity/guardian-device-session";
import {
  clearProductionGuardianSessionCookies,
  getAuthorizedSupabaseGuardian,
  getAuthorizedProductionGuardianSession,
  PRODUCTION_GUARDIAN_ACCESS_COOKIE,
  PRODUCTION_GUARDIAN_REFRESH_COOKIE,
  refreshAuthorizedSupabaseGuardian,
  setProductionGuardianSessionCookies,
} from "@/services/identity/production-guardian-session";
import {
  readSupabaseAuthConfiguration,
  refreshSupabaseSession,
  revokeSupabaseSession,
  signInWithSupabasePassword,
} from "@/services/identity/supabase-auth";

const MAX_FAILED_ATTEMPTS = 5;
const ATTEMPT_WINDOW_MS = 5 * 60 * 1_000;

interface FailedAttemptWindow {
  readonly count: number;
  readonly resetAt: number;
}

const failedAttempts = new Map<string, FailedAttemptWindow>();

function clientKey(request: Request): string {
  const forwarded = request.headers.get("x-forwarded-for")?.split(",")[0]?.trim();
  const parsed = guardianClientKeySchema.safeParse(forwarded ?? "local");
  return parsed.success ? parsed.data : "invalid-client";
}

function activeAttemptWindow(key: string, nowMs: number): FailedAttemptWindow | null {
  const current = failedAttempts.get(key);
  if (!current || current.resetAt <= nowMs) {
    failedAttempts.delete(key);
    return null;
  }
  return current;
}

export async function GET() {
  const cookieStore = await cookies();
  const accessToken = productionAuthTokenSchema.safeParse(
    cookieStore.get(PRODUCTION_GUARDIAN_ACCESS_COOKIE)?.value,
  );
  const refreshToken = productionAuthTokenSchema.safeParse(
    cookieStore.get(PRODUCTION_GUARDIAN_REFRESH_COOKIE)?.value,
  );
  const deviceCredential = cookieStore.get(GUARDIAN_DEVICE_SESSION_COOKIE)?.value;

  if (accessToken.success) {
    const authorized = await getAuthorizedProductionGuardianSession(
      accessToken.data,
      deviceCredential,
    );
    if (authorized) {
      return secureJson({
        account: {
          email: authorized.identity.email,
          role: authorized.identity.account.role,
        },
        authenticated: true,
        deviceSessionId: authorized.deviceSession.id,
        mode: "production" as const,
        refreshAvailable: refreshToken.success,
      });
    }
  }

  if (refreshToken.success) {
    const refreshed = await refreshAuthorizedSupabaseGuardian(refreshToken.data);
    if (refreshed) {
      const deviceSession = await authorizeGuardianDeviceSession(
        refreshed.identity.account.id,
        deviceCredential,
      );
      if (!deviceSession) {
        const response = secureJson({ authenticated: false });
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
  }

  if (accessToken.success || refreshToken.success) {
    const response = secureJson({ authenticated: false });
    clearProductionGuardianSessionCookies(response);
    clearGuardianDeviceSessionCookie(response);
    return response;
  }
  const authenticated = await isGuardianAuthenticated();
  return secureJson({ authenticated, ...(authenticated ? { mode: "local" as const } : {}) });
}

function requestCookie(request: Request | undefined, name: string): string | undefined {
  const cookieHeader = request?.headers.get("cookie");
  if (!cookieHeader) return undefined;
  for (const segment of cookieHeader.split(";")) {
    const [cookieName, ...valueParts] = segment.trim().split("=");
    if (cookieName === name) return valueParts.join("=");
  }
  return undefined;
}

export async function POST(request: Request) {
  const nowMs = Date.now();
  const key = clientKey(request);
  const attemptWindow = activeAttemptWindow(key, nowMs);
  if (attemptWindow && attemptWindow.count >= MAX_FAILED_ATTEMPTS) {
    const response = secureJson({ error: "尝试次数过多，请稍后再试" }, { status: 429 });
    response.headers.set("retry-after", String(Math.ceil((attemptWindow.resetAt - nowMs) / 1_000)));
    return response;
  }

  const parsed = await readValidatedJson(request, guardianLoginRequestSchema, 1_024);
  if (!parsed.success) {
    return secureJson({ error: parsed.error }, { status: parsed.status });
  }

  if (parsed.data.email) {
    const configuration = readSupabaseAuthConfiguration();
    if (!configuration) {
      return secureJson({ error: "正式监护人账户尚未配置" }, { status: 503 });
    }
    const session = await signInWithSupabasePassword(configuration, {
      email: parsed.data.email,
      password: parsed.data.password,
    });
    if (!session.success) {
      failedAttempts.set(key, {
        count: (attemptWindow?.count ?? 0) + 1,
        resetAt: attemptWindow?.resetAt ?? nowMs + ATTEMPT_WINDOW_MS,
      });
      return secureJson({ error: "邮箱或密码不正确" }, { status: 401 });
    }
    const identity = await getAuthorizedSupabaseGuardian(session.data.access_token);
    if (!identity) {
      return secureJson({ error: "此账户尚未关联监护人资料" }, { status: 403 });
    }

    const deviceSession = await registerGuardianDeviceSession(identity.account.id, request).catch(
      () => null,
    );
    if (!deviceSession) {
      await revokeSupabaseSession(configuration, session.data.access_token);
      return secureJson({ error: "暂时无法建立安全设备会话" }, { status: 503 });
    }

    failedAttempts.delete(key);
    const response = secureJson({
      account: { email: identity.email, role: identity.account.role },
      authenticated: true,
      deviceSessionId: deviceSession.session.id,
      mode: "production" as const,
      refreshAvailable: true,
    });
    setProductionGuardianSessionCookies(response, session.data);
    setGuardianDeviceSessionCookie(response, deviceSession.credential);
    return response;
  }

  if (!isLocalGuardianLoginEnabled()) {
    return secureJson({ error: "正式环境必须使用邮箱与个人密码进入监护人中心" }, { status: 403 });
  }

  const localConfiguration = readGuardianSessionConfiguration();
  if (!localConfiguration) {
    return secureJson({ error: "监护人密码尚未配置" }, { status: 503 });
  }
  if (!verifyGuardianPassword(parsed.data.password, localConfiguration.passwordHash)) {
    failedAttempts.set(key, {
      count: (attemptWindow?.count ?? 0) + 1,
      resetAt: attemptWindow?.resetAt ?? nowMs + ATTEMPT_WINDOW_MS,
    });
    return secureJson({ error: "密码不正确" }, { status: 401 });
  }

  failedAttempts.delete(key);

  const response = secureJson({ authenticated: true });
  response.cookies.set(
    GUARDIAN_SESSION_COOKIE,
    createGuardianSessionToken(localConfiguration.sessionSecret),
    {
      httpOnly: true,
      maxAge: GUARDIAN_SESSION_MAX_AGE_SECONDS,
      path: "/",
      sameSite: "strict",
      secure: process.env.NODE_ENV === "production",
    },
  );
  return response;
}

export async function DELETE(request?: Request) {
  const configuration = readSupabaseAuthConfiguration();
  const accessToken = productionAuthTokenSchema.safeParse(
    requestCookie(request, PRODUCTION_GUARDIAN_ACCESS_COOKIE),
  );
  const refreshToken = productionAuthTokenSchema.safeParse(
    requestCookie(request, PRODUCTION_GUARDIAN_REFRESH_COOKIE),
  );
  const deviceCredential = requestCookie(request, GUARDIAN_DEVICE_SESSION_COOKIE);
  if (configuration && accessToken.success) {
    await revokeSupabaseSession(configuration, accessToken.data);
  } else if (configuration && refreshToken.success) {
    const refreshed = await refreshSupabaseSession(configuration, refreshToken.data);
    if (refreshed.success) {
      await revokeSupabaseSession(configuration, refreshed.data.access_token);
    }
  }
  await revokeGuardianDeviceSessionByCredential(
    deviceCredential,
    GuardianSessionRevocationReason.LOGOUT,
  ).catch(() => false);
  const response = secureJson({ authenticated: false });
  response.cookies.set(GUARDIAN_SESSION_COOKIE, "", {
    httpOnly: true,
    maxAge: 0,
    path: "/",
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
  });
  clearProductionGuardianSessionCookies(response);
  clearGuardianDeviceSessionCookie(response);
  return response;
}
