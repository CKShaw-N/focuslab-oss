// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { readValidatedJson, secureJson } from "@/lib/http-security";
import { mockSessionUpdateSchema } from "@/permissions";
import {
  getCurrentMockRole,
  isMockIdentityEnabled,
  MOCK_ROLE_COOKIE,
} from "@/services/identity/mock-session";

export async function GET() {
  return secureJson({
    enabled: isMockIdentityEnabled(process.env.NODE_ENV),
    role: await getCurrentMockRole(),
  });
}

export async function PUT(request: Request) {
  if (!isMockIdentityEnabled(process.env.NODE_ENV)) {
    return secureJson({ error: "模拟身份在生产环境不可用" }, { status: 404 });
  }

  const parsed = await readValidatedJson(request, mockSessionUpdateSchema, 1_024);
  if (!parsed.success) {
    return secureJson({ error: parsed.error }, { status: parsed.status });
  }

  const response = secureJson({ enabled: true, role: parsed.data.role });
  response.cookies.set(MOCK_ROLE_COOKIE, parsed.data.role, {
    httpOnly: true,
    maxAge: 60 * 60 * 8,
    sameSite: "lax",
    secure: process.env.NODE_ENV === "production",
    path: "/",
  });
  return response;
}
