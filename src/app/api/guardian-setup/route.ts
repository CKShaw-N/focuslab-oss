// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { readValidatedJson, secureJson } from "@/lib/http-security";
import { guardianSetupRequestSchema, type GuardianSetupStatus } from "@/schemas";
import {
  checkGuardianSetupCode,
  clearGuardianSetupCode,
  ensureGuardianSetupCode,
  writeStoredGuardianCredentials,
} from "@/services/identity/guardian-local-credentials";
import {
  createGuardianPasswordHash,
  createGuardianSessionToken,
  GUARDIAN_SESSION_COOKIE,
  GUARDIAN_SESSION_MAX_AGE_SECONDS,
  isLocalGuardianLoginEnabled,
  readGuardianSessionConfiguration,
} from "@/services/identity/guardian-session";

function setupStatus(): GuardianSetupStatus {
  if (!isLocalGuardianLoginEnabled()) return "unavailable";
  return readGuardianSessionConfiguration() ? "done" : "needed";
}

export function GET() {
  const status = setupStatus();
  if (status === "needed") ensureGuardianSetupCode();
  return secureJson({ status });
}

export async function POST(request: Request) {
  const parsed = await readValidatedJson(request, guardianSetupRequestSchema, 1_024);
  if (!parsed.success) {
    return secureJson({ error: "请填写 6 位设置码和至少 8 位的密码" }, { status: parsed.status });
  }

  const status = setupStatus();
  if (status === "unavailable") {
    return secureJson({ error: "这个版本要用家长邮箱账户登录，不能在这里设置" }, { status: 403 });
  }
  if (status === "done") {
    return secureJson({ error: "监护密码已经设好了，请直接用它进入家长中心" }, { status: 409 });
  }

  if (!checkGuardianSetupCode(parsed.data.code)) {
    return secureJson(
      { error: "设置码不对。请再看一眼运行 FocusLab 的电脑窗口里的 6 位数字。" },
      { status: 403 },
    );
  }

  let sessionSecret: string;
  try {
    sessionSecret = writeStoredGuardianCredentials(
      createGuardianPasswordHash(parsed.data.password),
    ).sessionSecret;
  } catch {
    return secureJson(
      { error: "这台服务器不能保存设置。线上版本需要在服务器的设置里配置监护密码。" },
      { status: 503 },
    );
  }
  clearGuardianSetupCode();

  // The parent who just chose the password goes straight into the parent area.
  const response = secureJson({ status: "done" satisfies GuardianSetupStatus });
  response.cookies.set(GUARDIAN_SESSION_COOKIE, createGuardianSessionToken(sessionSecret), {
    httpOnly: true,
    maxAge: GUARDIAN_SESSION_MAX_AGE_SECONDS,
    path: "/",
    sameSite: "strict",
    secure: process.env.NODE_ENV === "production",
  });
  return response;
}
