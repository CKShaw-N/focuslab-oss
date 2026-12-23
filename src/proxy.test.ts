// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { NextRequest } from "next/server";
import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  authorizeDevice: vi.fn(),
  authorized: vi.fn(),
  clear: vi.fn(),
  clearDevice: vi.fn(),
  refresh: vi.fn(),
  set: vi.fn(),
}));

vi.mock("@/services/identity/guardian-device-session", () => ({
  authorizeGuardianDeviceSession: state.authorizeDevice,
  clearGuardianDeviceSessionCookie: state.clearDevice,
  GUARDIAN_DEVICE_SESSION_COOKIE: "focuslab_device_session",
}));

vi.mock("@/services/identity/production-guardian-session", () => ({
  clearProductionGuardianSessionCookies: state.clear,
  getAuthorizedProductionGuardianSession: state.authorized,
  PRODUCTION_GUARDIAN_ACCESS_COOKIE: "focuslab_auth_access",
  PRODUCTION_GUARDIAN_REFRESH_COOKIE: "focuslab_auth_refresh",
  refreshAuthorizedSupabaseGuardian: state.refresh,
  setProductionGuardianSessionCookies: state.set,
}));

import { proxy } from "../proxy";

describe("guardian portal session proxy", () => {
  beforeEach(() => {
    state.authorizeDevice.mockReset();
    state.authorized.mockReset();
    state.clear.mockReset();
    state.clearDevice.mockReset();
    state.refresh.mockReset();
    state.set.mockReset();
  });

  it("rotates an expired production session before entering a protected portal", async () => {
    const request = new NextRequest("http://localhost/parent/tasks", {
      headers: {
        cookie: `focuslab_auth_refresh=${"r".repeat(40)}; focuslab_device_session=${"d".repeat(43)}`,
      },
    });
    const refreshed = {
      identity: {
        account: {
          authUserId: "11111111-2222-4333-8444-555555555555",
          id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
          role: "PARENT",
          status: "ACTIVE",
        },
        email: "parent@example.com",
      },
      session: {
        access_token: "a".repeat(40),
        expires_in: 3600,
        refresh_token: "s".repeat(40),
        token_type: "bearer",
        user: {
          email: "parent@example.com",
          id: "11111111-2222-4333-8444-555555555555",
        },
      },
    };
    state.refresh.mockResolvedValue(refreshed);
    state.authorizeDevice.mockResolvedValue({
      id: "99999999-8888-4777-8666-555555555555",
    });

    const response = await proxy(request);

    expect(response.status).toBe(307);
    expect(response.headers.get("location")).toBe("http://localhost/parent/tasks");
    expect(state.set).toHaveBeenCalledWith(response, refreshed.session);
  });

  it("does not call the auth service when no validated refresh cookie exists", async () => {
    const response = await proxy(new NextRequest("http://localhost/parent"));

    expect(response.status).toBe(200);
    expect(state.refresh).not.toHaveBeenCalled();
  });

  it("clears production cookies when a registered device session has been revoked", async () => {
    const request = new NextRequest("http://localhost/parent/account", {
      headers: {
        cookie: `focuslab_auth_access=${"a".repeat(40)}; focuslab_device_session=${"d".repeat(43)}`,
      },
    });
    state.authorized.mockResolvedValue(null);

    const response = await proxy(request);

    expect(response.status).toBe(200);
    expect(state.authorized).toHaveBeenCalledWith("a".repeat(40), "d".repeat(43));
    expect(state.clear).toHaveBeenCalledWith(response);
    expect(state.clearDevice).toHaveBeenCalledWith(response);
  });
});
