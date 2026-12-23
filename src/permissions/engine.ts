// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { moduleAccessPolicySchema, trainingAccessRequestSchema } from "./schemas";
import type {
  ModuleAccessPolicy,
  ParentControlSnapshot,
  PermissionDecision,
  PortalRole,
} from "./types";

function timeToMinutes(value: string): number {
  const [hours = "0", minutes = "0"] = value.split(":");
  return Number(hours) * 60 + Number(minutes);
}

function isMinuteInsideWindow(minute: number, start: number, end: number): boolean {
  if (start < end) return minute >= start && minute <= end;
  return minute >= start || minute <= end;
}

export function findModulePolicy(
  snapshot: ParentControlSnapshot,
  moduleId: string,
): ModuleAccessPolicy | null {
  return snapshot.modulePolicies.find((policy) => policy.moduleId === moduleId) ?? null;
}

export function canAccessPortal(role: PortalRole, portal: PortalRole): boolean {
  return role === portal;
}

export function evaluateTrainingAccess(
  policyInput: unknown,
  requestInput: unknown,
): PermissionDecision {
  const policy = moduleAccessPolicySchema.parse(policyInput);
  const request = trainingAccessRequestSchema.parse(requestInput);

  if (policy.moduleId !== request.moduleId || !policy.authorized) {
    return { allowed: false, reason: "module-not-authorized" };
  }
  if (request.size !== undefined && !policy.allowedSizes.includes(request.size)) {
    return { allowed: false, reason: "size-not-authorized" };
  }
  if (request.mode !== undefined && !policy.allowedModes.includes(request.mode)) {
    return { allowed: false, reason: "mode-not-authorized" };
  }
  if (request.usedTodayMinutes >= policy.dailyMinutes) {
    return { allowed: false, reason: "daily-limit-reached" };
  }

  const now = new Date(request.nowMs);
  const minute = now.getHours() * 60 + now.getMinutes();
  const insideAvailableWindow = policy.availabilityWindows.some((window) =>
    isMinuteInsideWindow(minute, timeToMinutes(window.start), timeToMinutes(window.end)),
  );
  if (!insideAvailableWindow) {
    return { allowed: false, reason: "outside-available-time" };
  }

  return { allowed: true, reason: "allowed" };
}
