// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { readValidatedJson, secureJson } from "@/lib/http-security";
import { productionGuardianRecoverySchema } from "@/schemas";
import {
  readSupabaseAuthConfiguration,
  requestSupabasePasswordRecovery,
} from "@/services/identity/supabase-auth";

export async function POST(request: Request) {
  const parsed = await readValidatedJson(request, productionGuardianRecoverySchema, 1_024);
  if (!parsed.success) {
    return secureJson({ error: parsed.error }, { status: parsed.status });
  }

  const configuration = readSupabaseAuthConfiguration();
  if (!configuration) {
    return secureJson({ error: "正式监护人账户尚未配置" }, { status: 503 });
  }

  const result = await requestSupabasePasswordRecovery(configuration, parsed.data.email);
  if (!result.success && result.code === "auth_unavailable") {
    return secureJson({ error: "密码恢复服务暂时不可用" }, { status: 503 });
  }

  // Always return the same response to avoid exposing whether an email is registered.
  return secureJson({ accepted: true });
}
