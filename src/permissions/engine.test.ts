// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import {
  canAccessPortal,
  createDefaultParentControlSnapshot,
  evaluateTrainingAccess,
  findModulePolicy,
} from ".";

function schultePolicy() {
  const policy = findModulePolicy(createDefaultParentControlSnapshot(), "schulte-grid");
  if (!policy) throw new Error("Missing Schulte policy fixture");
  return policy;
}

describe("Permission Engine", () => {
  it("keeps child, parent and admin portals isolated", () => {
    expect(canAccessPortal("child", "child")).toBe(true);
    expect(canAccessPortal("child", "parent")).toBe(false);
    expect(canAccessPortal("child", "admin")).toBe(false);
  });
  it("denies a module that the parent has not authorized", () => {
    const policy = { ...schultePolicy(), authorized: false };
    expect(
      evaluateTrainingAccess(policy, {
        moduleId: "schulte-grid",
        nowMs: new Date(2026, 6, 16, 10).getTime(),
        usedTodayMinutes: 0,
      }),
    ).toEqual({ allowed: false, reason: "module-not-authorized" });
  });

  it("enforces size, mode and daily limits", () => {
    const policy = {
      ...schultePolicy(),
      allowedSizes: [3],
      allowedModes: ["standard-sequence"],
      dailyMinutes: 20,
    };
    const base = {
      moduleId: "schulte-grid",
      nowMs: new Date(2026, 6, 16, 10).getTime(),
      usedTodayMinutes: 0,
    };

    expect(evaluateTrainingAccess(policy, { ...base, size: 5 }).reason).toBe("size-not-authorized");
    expect(evaluateTrainingAccess(policy, { ...base, mode: "reverse-sequence" }).reason).toBe(
      "mode-not-authorized",
    );
    expect(evaluateTrainingAccess(policy, { ...base, usedTodayMinutes: 20 }).reason).toBe(
      "daily-limit-reached",
    );
  });

  it("supports normal and overnight availability windows", () => {
    const daytime = { ...schultePolicy(), availabilityWindows: [{ start: "09:00", end: "18:00" }] };
    const overnight = {
      ...schultePolicy(),
      availabilityWindows: [{ start: "20:00", end: "07:00" }],
    };
    const request = { moduleId: "schulte-grid", usedTodayMinutes: 0 };

    expect(
      evaluateTrainingAccess(daytime, {
        ...request,
        nowMs: new Date(2026, 6, 16, 8, 59).getTime(),
      }).reason,
    ).toBe("outside-available-time");
    expect(
      evaluateTrainingAccess(overnight, {
        ...request,
        nowMs: new Date(2026, 6, 16, 22).getTime(),
      }).allowed,
    ).toBe(true);
  });
});
