// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { PortalRole } from "@/permissions";

import { isGuardianAuthenticated } from "./guardian-session";
import { getCurrentMockRole } from "./mock-session";
import { isProductionGuardianAuthenticated } from "./production-guardian-session";

export function isGuardianCapability(role: PortalRole): boolean {
  return role === "parent" || role === "admin";
}

export async function canAccessPortalSession(requiredRole: PortalRole): Promise<boolean> {
  const mockRole = await getCurrentMockRole();
  if (requiredRole === "child") return mockRole === "child";
  if (isGuardianCapability(mockRole)) return true;
  if (await isProductionGuardianAuthenticated()) return true;
  return isGuardianAuthenticated();
}
