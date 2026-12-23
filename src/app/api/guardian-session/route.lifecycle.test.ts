// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { beforeEach, describe, expect, it, vi } from "vitest";

const state = vi.hoisted(() => ({
  access: "a".repeat(40) as string | undefined,
  authorized: vi.fn(),
  clear: vi.fn(),
  clearDevice: vi.fn(),
  device: vi.fn(),
  deviceCredential: "d".repeat(43) as string | undefined,
  identity: vi.fn(),
  refresh: vi.fn(),
  refreshToken: "r".repeat(40) as string | undefined,
  set: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn().mockResolvedValue({
    get: (name: string) => {
      const value =
        name === "focuslab_auth_access"
          ? state.access
          : name === "focuslab_auth_refresh"
            ? state.refreshToken
            : name === "focuslab_device_session"
              ? state.deviceCredential
              : undefined;
      return value ? { value } : undefined;
    },
  }),
}));

vi.mock("@/services/identity/guardian-device-session", () => ({
  authorizeGuardianDeviceSession: state.device,
  clearGuardianDeviceSessionCookie: state.clearDevice,
  GUARDIAN_DEVICE_SESSION_COOKIE: "focuslab_device_session",
  registerGuardianDeviceSession: vi.fn(),
  revokeGuardianDeviceSessionByCredential: vi.fn(),
  setGuardianDeviceSessionCookie: vi.fn(),
}));

vi.mock("@/services/identity/guardian-session", () => ({
  createGuardianSessionToken: vi.fn(),
  GUARDIAN_SESSION_COOKIE: "focuslab_guardian_session",
  GUARDIAN_SESSION_MAX_AGE_SECONDS: 900,
  isGuardianAuthenticated: vi.fn().mockResolvedValue(false),
  isLocalGuardianLoginEnabled: vi.fn().mockReturnValue(false),
  readGuardianSessionConfiguration: vi.fn(),
  verifyGuardianPassword: vi.fn(),
}));

vi.mock("@/services/identity/production-guardian-session", () => ({
  clearProductionGuardianSessionCookies: state.clear,
  getAuthorizedSupabaseGuardian: state.identity,
  getAuthorizedProductionGuardianSession: state.authorized,
  PRODUCTION_GUARDIAN_ACCESS_COOKIE: "focuslab_auth_access",
  PRODUCTION_GUARDIAN_REFRESH_COOKIE: "focuslab_auth_refresh",
  refreshAuthorizedSupabaseGuardian: state.refresh,
  setProductionGuardianSessionCookies: state.set,
}));

vi.mock("@/services/identity/supabase-auth", () => ({
  readSupabaseAuthConfiguration: vi.fn(),
  refreshSupabaseSession: vi.fn(),
  revokeSupabaseSession: vi.fn(),
  signInWithSupabasePassword: vi.fn(),
}));

import { GET } from "./route";

describe("guardian session lifecycle", () => {
  beforeEach(() => {
    state.access = "a".repeat(40);
    state.authorized.mockReset();
    state.refreshToken = "r".repeat(40);
    state.deviceCredential = "d".repeat(43);
    state.clear.mockReset();
    state.clearDevice.mockReset();
    state.device.mockReset();
    state.identity.mockReset();
    state.refresh.mockReset();
    state.set.mockReset();
  });

  it("reports a validated production account without exposing tokens", async () => {
    state.authorized.mockResolvedValue({
      deviceSession: { id: "99999999-8888-4777-8666-555555555555" },
      identity: {
        account: {
          authUserId: "11111111-2222-4333-8444-555555555555",
          id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
          role: "PARENT",
          status: "ACTIVE",
        },
        email: "parent@example.com",
      },
    });

    const response = await GET();
    const body: unknown = await response.json();

    expect(body).toEqual({
      account: { email: "parent@example.com", role: "PARENT" },
      authenticated: true,
      deviceSessionId: "99999999-8888-4777-8666-555555555555",
      mode: "production",
      refreshAvailable: true,
    });
    expect(JSON.stringify(body)).not.toContain("a".repeat(40));
    expect(JSON.stringify(body)).not.toContain("r".repeat(40));
  });

  it("rotates the refresh token after an expired access cookie", async () => {
    state.access = undefined;
    const refreshed = {
      identity: {
        account: {
          authUserId: "11111111-2222-4333-8444-555555555555",
          id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
          role: "ADMIN",
          status: "ACTIVE",
        },
        email: "admin@example.com",
      },
      session: {
        access_token: "b".repeat(40),
        expires_in: 3600,
        refresh_token: "s".repeat(40),
        token_type: "bearer",
        user: {
          email: "admin@example.com",
          id: "11111111-2222-4333-8444-555555555555",
        },
      },
    };
    state.refresh.mockResolvedValue(refreshed);
    state.device.mockResolvedValue({ id: "99999999-8888-4777-8666-555555555555" });

    const response = await GET();

    expect(response.status).toBe(200);
    expect(state.refresh).toHaveBeenCalledWith(state.refreshToken);
    expect(state.device).toHaveBeenCalledWith(
      refreshed.identity.account.id,
      state.deviceCredential,
    );
    expect(state.set).toHaveBeenCalledWith(response, refreshed.session);
  });
});
