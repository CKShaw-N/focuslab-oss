// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { readValidatedJson, secureJson } from "@/lib/http-security";
import { parentControlSnapshotSchema } from "@/permissions";
import { canAccessPortalSession } from "@/services/identity/portal-access";
import { getServerParentControlStore } from "@/services/parent-controls/parent-control-store";

function forbidden() {
  return secureJson({ error: "只有已验证的监护人可以管理儿童权限" }, { status: 403 });
}

export async function GET() {
  if (!(await canAccessPortalSession("parent"))) return forbidden();
  return secureJson(await getServerParentControlStore().load());
}

export async function PUT(request: Request) {
  if (!(await canAccessPortalSession("parent"))) return forbidden();
  const parsed = await readValidatedJson(request, parentControlSnapshotSchema, 256_000);
  if (!parsed.success) {
    return secureJson({ error: parsed.error }, { status: parsed.status });
  }
  return secureJson(await getServerParentControlStore().save(parsed.data));
}

export async function DELETE() {
  return secureJson({ error: "家长不能卸载平台模块" }, { status: 405 });
}
