// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { readValidatedJson, secureJson } from "@/lib/http-security";
import { productionGuardianPasswordUpdateSchema } from "@/schemas";
import {
  readSupabaseAuthConfiguration,
  updateSupabasePassword,
} from "@/services/identity/supabase-auth";

export async function POST(request: Request) {
  const parsed = await readValidatedJson(request, productionGuardianPasswordUpdateSchema, 10_240);
  if (!parsed.success) {
    return secureJson({ error: parsed.error }, { status: parsed.status });
  }

  const configuration = readSupabaseAuthConfiguration();
  if (!configuration) {
    return secureJson({ error: "正式监护人账户尚未配置" }, { status: 503 });
  }

  const result = await updateSupabasePassword(configuration, parsed.data);
  if (!result.success) {
    return secureJson({ error: "恢复链接无效或已经过期" }, { status: 401 });
  }
  return secureJson({ updated: true });
}
