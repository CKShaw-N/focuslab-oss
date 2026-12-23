// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { beforeEach, describe, expect, it, vi } from "vitest";

import type { PortalRole } from "@/permissions";

const session = vi.hoisted(() => ({ guardian: false, role: "child" as PortalRole }));

vi.mock("./guardian-session", () => ({
  isGuardianAuthenticated: () => Promise.resolve(session.guardian),
}));
vi.mock("./mock-session", () => ({
  getCurrentMockRole: () => Promise.resolve(session.role),
}));

import { canAccessPortalSession } from "./portal-access";

describe("unified guardian portal access", () => {
  beforeEach(() => {
    session.guardian = false;
    session.role = "child";
  });

  it("keeps both management capabilities hidden from a child", async () => {
    await expect(canAccessPortalSession("parent")).resolves.toBe(false);
    await expect(canAccessPortalSession("admin")).resolves.toBe(false);
  });

  it("opens parent and administrator capabilities after guardian verification", async () => {
    session.guardian = true;
    await expect(canAccessPortalSession("parent")).resolves.toBe(true);
    await expect(canAccessPortalSession("admin")).resolves.toBe(true);
  });

  it("retains test-only legacy roles as guardian capabilities", async () => {
    session.role = "parent";
    await expect(canAccessPortalSession("admin")).resolves.toBe(true);
  });
});
