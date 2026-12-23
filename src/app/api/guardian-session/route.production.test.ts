// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { afterEach, describe, expect, it, vi } from "vitest";

const production = vi.hoisted(() => ({
  identity: vi.fn(),
  registerDevice: vi.fn(),
  revoke: vi.fn(),
  signIn: vi.fn(),
}));

vi.mock("@/services/identity/guardian-device-session", () => ({
  authorizeGuardianDeviceSession: vi.fn(),
  clearGuardianDeviceSessionCookie: vi.fn(),
  GUARDIAN_DEVICE_SESSION_COOKIE: "focuslab_device_session",
  registerGuardianDeviceSession: production.registerDevice,
  revokeGuardianDeviceSessionByCredential: vi.fn(),
  setGuardianDeviceSessionCookie: (
    response: { cookies: { set: (name: string, value: string) => void } },
    credential: string,
  ) => response.cookies.set("focuslab_device_session", credential),
}));

vi.mock("@/services/identity/production-guardian-session", () => ({
  clearProductionGuardianSessionCookies: vi.fn(),
  getAuthorizedSupabaseGuardian: production.identity,
  getAuthorizedProductionGuardianSession: vi.fn(),
  PRODUCTION_GUARDIAN_ACCESS_COOKIE: "focuslab_auth_access",
  PRODUCTION_GUARDIAN_REFRESH_COOKIE: "focuslab_auth_refresh",
  refreshAuthorizedSupabaseGuardian: vi.fn(),
  setProductionGuardianSessionCookies: vi.fn(
    (
      response: {
        cookies: {
          set: (
            name: string,
            value: string,
            options: { httpOnly: boolean; maxAge: number },
          ) => void;
        };
      },
      session: { access_token: string; expires_in: number; refresh_token: string },
    ) => {
      response.cookies.set("focuslab_auth_access", session.access_token, {
        httpOnly: true,
        maxAge: session.expires_in,
      });
      response.cookies.set("focuslab_auth_refresh", session.refresh_token, {
        httpOnly: true,
        maxAge: 2_592_000,
      });
    },
  ),
}));

vi.mock("@/services/identity/supabase-auth", () => ({
  readSupabaseAuthConfiguration: vi.fn().mockReturnValue({
    anonKey: "focuslab-public-anon-key-for-tests",
    url: "https://project.supabase.co",
  }),
  refreshSupabaseSession: vi.fn(),
  revokeSupabaseSession: production.revoke,
  signInWithSupabasePassword: production.signIn,
}));

import { POST } from "./route";

describe("guardian session production login", () => {
  afterEach(() => {
    production.identity.mockReset();
    production.registerDevice.mockReset();
    production.revoke.mockReset();
    production.signIn.mockReset();
  });

  it("sets an HttpOnly access cookie only for a mapped guardian", async () => {
    production.signIn.mockResolvedValue({
      data: {
        access_token: "a".repeat(40),
        expires_in: 3600,
        refresh_token: "r".repeat(40),
        token_type: "bearer",
        user: { email: "parent@example.com", id: "11111111-2222-4333-8444-555555555555" },
      },
      success: true,
    });
    production.identity.mockResolvedValue({
      account: {
        authUserId: "11111111-2222-4333-8444-555555555555",
        id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
        role: "PARENT",
        status: "ACTIVE",
      },
      email: "parent@example.com",
    });
    production.registerDevice.mockResolvedValue({
      credential: "d".repeat(43),
      session: { id: "11111111-2222-4333-8444-555555555555" },
    });

    const response = await POST(
      new Request("http://localhost/api/guardian-session", {
        body: JSON.stringify({ email: "parent@example.com", password: "valid-password" }),
        headers: { "content-type": "application/json" },
        method: "POST",
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      account: { email: "parent@example.com", role: "PARENT" },
      authenticated: true,
      deviceSessionId: "11111111-2222-4333-8444-555555555555",
      mode: "production",
      refreshAvailable: true,
    });
    expect(response.headers.get("set-cookie")).toContain("focuslab_auth_access=");
    expect(response.headers.get("set-cookie")).toContain("focuslab_auth_refresh=");
    expect(response.headers.get("set-cookie")).toContain("focuslab_device_session=");
    expect(response.headers.get("set-cookie")).toContain("HttpOnly");
  });

  it("rejects an authenticated Supabase user without an internal guardian record", async () => {
    production.signIn.mockResolvedValue({
      data: {
        access_token: "a".repeat(40),
        expires_in: 3600,
        refresh_token: "r".repeat(40),
        token_type: "bearer",
        user: { email: "unknown@example.com", id: "11111111-2222-4333-8444-555555555555" },
      },
      success: true,
    });
    production.identity.mockResolvedValue(null);

    const response = await POST(
      new Request("http://localhost/api/guardian-session", {
        body: JSON.stringify({ email: "unknown@example.com", password: "valid-password" }),
        headers: { "content-type": "application/json" },
        method: "POST",
      }),
    );
    expect(response.status).toBe(403);
  });

  it("fails closed and revokes the upstream session when device registration is unavailable", async () => {
    const accessToken = "a".repeat(40);
    production.signIn.mockResolvedValue({
      data: {
        access_token: accessToken,
        expires_in: 3600,
        refresh_token: "r".repeat(40),
        token_type: "bearer",
        user: { email: "parent@example.com", id: "11111111-2222-4333-8444-555555555555" },
      },
      success: true,
    });
    production.identity.mockResolvedValue({
      account: {
        authUserId: "11111111-2222-4333-8444-555555555555",
        id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
        role: "PARENT",
        status: "ACTIVE",
      },
      email: "parent@example.com",
    });
    production.registerDevice.mockRejectedValue(new Error("database unavailable"));

    const response = await POST(
      new Request("http://localhost/api/guardian-session", {
        body: JSON.stringify({ email: "parent@example.com", password: "valid-password" }),
        headers: { "content-type": "application/json" },
        method: "POST",
      }),
    );

    expect(response.status).toBe(503);
    expect(await response.json()).toEqual({ error: "暂时无法建立安全设备会话" });
    expect(production.revoke).toHaveBeenCalledWith(
      expect.objectContaining({ url: "https://project.supabase.co" }),
      accessToken,
    );
    expect(response.headers.get("set-cookie")).toBeNull();
  });
});
