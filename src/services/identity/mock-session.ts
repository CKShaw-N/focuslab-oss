// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { cookies } from "next/headers";
import { z } from "zod";

import { portalRoleSchema, type PortalRole } from "@/permissions";

export const MOCK_ROLE_COOKIE = "focuslab_mock_role";

const mockIdentityEnvironmentSchema = z.enum(["development", "test"]);

export function isMockIdentityEnabled(nodeEnvironmentInput: unknown): boolean {
  return mockIdentityEnvironmentSchema.safeParse(nodeEnvironmentInput).success;
}

export async function getCurrentMockRole(): Promise<PortalRole> {
  if (!isMockIdentityEnabled(process.env.NODE_ENV)) return "child";

  const cookieStore = await cookies();
  const result = portalRoleSchema.safeParse(cookieStore.get(MOCK_ROLE_COOKIE)?.value);
  return result.success ? result.data : "child";
}
