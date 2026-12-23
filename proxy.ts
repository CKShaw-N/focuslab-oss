// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { type NextRequest, NextResponse } from "next/server";

import { productionAuthTokenSchema } from "@/schemas";
import {
  authorizeGuardianDeviceSession,
  clearGuardianDeviceSessionCookie,
  GUARDIAN_DEVICE_SESSION_COOKIE,
} from "@/services/identity/guardian-device-session";
import {
  clearProductionGuardianSessionCookies,
  getAuthorizedProductionGuardianSession,
  PRODUCTION_GUARDIAN_ACCESS_COOKIE,
  PRODUCTION_GUARDIAN_REFRESH_COOKIE,
  refreshAuthorizedSupabaseGuardian,
  setProductionGuardianSessionCookies,
} from "@/services/identity/production-guardian-session";

export async function proxy(request: NextRequest) {
  const deviceCredential = request.cookies.get(GUARDIAN_DEVICE_SESSION_COOKIE)?.value;
  const accessToken = productionAuthTokenSchema.safeParse(
    request.cookies.get(PRODUCTION_GUARDIAN_ACCESS_COOKIE)?.value,
  );
  if (accessToken.success) {
    const authorized = await getAuthorizedProductionGuardianSession(
      accessToken.data,
      deviceCredential,
    );
    if (authorized) return NextResponse.next();
    const response = NextResponse.next();
    clearProductionGuardianSessionCookies(response);
    clearGuardianDeviceSessionCookie(response);
    return response;
  }

  const refreshToken = productionAuthTokenSchema.safeParse(
    request.cookies.get(PRODUCTION_GUARDIAN_REFRESH_COOKIE)?.value,
  );
  if (!refreshToken.success || !deviceCredential) return NextResponse.next();

  const refreshed = await refreshAuthorizedSupabaseGuardian(refreshToken.data);
  if (!refreshed) {
    const response = NextResponse.next();
    clearProductionGuardianSessionCookies(response);
    clearGuardianDeviceSessionCookie(response);
    return response;
  }

  const deviceSession = await authorizeGuardianDeviceSession(
    refreshed.identity.account.id,
    deviceCredential,
  );
  if (!deviceSession) {
    const response = NextResponse.next();
    clearProductionGuardianSessionCookies(response);
    clearGuardianDeviceSessionCookie(response);
    return response;
  }

  const response = NextResponse.redirect(request.nextUrl);
  setProductionGuardianSessionCookies(response, refreshed.session);
  return response;
}

export const config = {
  matcher: ["/admin/:path*", "/parent/:path*"],
};
