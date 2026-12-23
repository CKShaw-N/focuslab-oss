// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  authorizeDevice: vi.fn(),
  clear: vi.fn(),
  clearDevice: vi.fn(),
  refresh: vi.fn(),
  set: vi.fn(),
  token: "r".repeat(40),
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn().mockResolvedValue({
    get: (name: string) =>
      name === "focuslab_auth_refresh"
        ? { value: state.token }
        : name === "focuslab_device_session"
          ? { value: "d".repeat(43) }
          : undefined,
  }),
}));

vi.mock("@/services/identity/guardian-device-session", () => ({
  authorizeGuardianDeviceSession: state.authorizeDevice,
  clearGuardianDeviceSessionCookie: state.clearDevice,
  GUARDIAN_DEVICE_SESSION_COOKIE: "focuslab_device_session",
}));

vi.mock("@/services/identity/production-guardian-session", () => ({
  clearProductionGuardianSessionCookies: state.clear,
  PRODUCTION_GUARDIAN_REFRESH_COOKIE: "focuslab_auth_refresh",
  refreshAuthorizedSupabaseGuardian: state.refresh,
  setProductionGuardianSessionCookies: state.set,
}));

import { POST } from "./route";

describe("guardian session refresh API", () => {
  beforeEach(() => {
    state.authorizeDevice.mockReset();
    state.clear.mockReset();
    state.clearDevice.mockReset();
    state.refresh.mockReset();
    state.set.mockReset();
    state.token = "r".repeat(40);
  });

  it("rotates a mapped production guardian session", async () => {
    const session = {
      access_token: "a".repeat(40),
      expires_in: 3600,
      refresh_token: "s".repeat(40),
      token_type: "bearer" as const,
      user: { email: "parent@example.com", id: "11111111-2222-4333-8444-555555555555" },
    };
    state.refresh.mockResolvedValue({
      identity: {
        account: {
          authUserId: session.user.id,
          id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
          role: "PARENT",
          status: "ACTIVE",
        },
        email: session.user.email,
      },
      session,
    });
    state.authorizeDevice.mockResolvedValue({
      id: "99999999-8888-4777-8666-555555555555",
    });

    const response = await POST();

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      account: { email: "parent@example.com", role: "PARENT" },
      authenticated: true,
      deviceSessionId: "99999999-8888-4777-8666-555555555555",
      mode: "production",
      refreshAvailable: true,
    });
    expect(state.refresh).toHaveBeenCalledWith(state.token);
    expect(state.set).toHaveBeenCalledWith(response, session);
  });

  it("clears cookies when the rotated session is no longer valid", async () => {
    state.refresh.mockResolvedValue(null);

    const response = await POST();

    expect(response.status).toBe(401);
    expect(state.clear).toHaveBeenCalledWith(response);
    expect(state.clearDevice).toHaveBeenCalledWith(response);
  });
});
