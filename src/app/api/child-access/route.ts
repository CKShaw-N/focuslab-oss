// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { readValidatedJson, secureJson } from "@/lib/http-security";
import {
  evaluateTrainingAccess,
  findModulePolicy,
  trainingAccessRequestSchema,
} from "@/permissions";
import { getCurrentMockRole } from "@/services/identity/mock-session";
import { getServerParentControlStore } from "@/services/parent-controls/parent-control-store";

function forbidden() {
  return secureJson({ error: "当前身份不能读取儿童训练权限" }, { status: 403 });
}

export async function GET() {
  if ((await getCurrentMockRole()) !== "child") return forbidden();
  return secureJson(await getServerParentControlStore().load());
}

export async function POST(request: Request) {
  if ((await getCurrentMockRole()) !== "child") return forbidden();
  const parsed = await readValidatedJson(request, trainingAccessRequestSchema, 8_192);
  if (!parsed.success) {
    return secureJson({ error: parsed.error }, { status: parsed.status });
  }
  const snapshot = await getServerParentControlStore().load();
  const policy = findModulePolicy(snapshot, parsed.data.moduleId);
  if (!policy) {
    return secureJson({ allowed: false, reason: "module-not-authorized" });
  }
  return secureJson(evaluateTrainingAccess(policy, parsed.data));
}
