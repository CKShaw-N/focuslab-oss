// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { afterEach, describe, expect, it, vi } from "vitest";
import { NextResponse } from "next/server";

import type { GuardianAccountRepository } from "./production-guardian-session";
import {
  isActiveGuardianAccount,
  isAuthorizedSupabaseGuardian,
  refreshAuthorizedSupabaseGuardian,
  setProductionGuardianSessionCookies,
} from "./production-guardian-session";

const authUserId = "11111111-2222-4333-8444-555555555555";

describe("production guardian authorization", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("accepts only active internal guardian accounts", () => {
    expect(
      isActiveGuardianAccount({ authUserId, id: authUserId, role: "PARENT", status: "ACTIVE" }),
    ).toBe(true);
    expect(
      isActiveGuardianAccount({ authUserId, id: authUserId, role: "ADMIN", status: "SUSPENDED" }),
    ).toBe(false);
    expect(isActiveGuardianAccount(null)).toBe(false);
  });

  it("keeps rotated access and refresh tokens in protected cookies", () => {
    const response = NextResponse.json({ authenticated: true });
    setProductionGuardianSessionCookies(response, {
      access_token: "a".repeat(40),
      expires_in: 3600,
      refresh_token: "r".repeat(40),
      token_type: "bearer",
      user: { email: "parent@example.com", id: authUserId },
    });

    const cookieHeader = response.headers.get("set-cookie") ?? "";
    expect(cookieHeader).toContain("focuslab_auth_access=");
    expect(cookieHeader).toContain("focuslab_auth_refresh=");
    expect(cookieHeader).toContain("HttpOnly");
    expect(cookieHeader).toContain("SameSite=strict");
    expect(cookieHeader).not.toContain("SameSite=None");
  });

  it("maps a validated Supabase identity to the internal user record", async () => {
    vi.stubEnv("SUPABASE_URL", "https://project.supabase.co");
    vi.stubEnv("SUPABASE_ANON_KEY", "focuslab-public-anon-key-for-tests");
    vi.stubGlobal(
      "fetch",
      vi.fn().mockResolvedValue(
        new Response(JSON.stringify({ email: "parent@example.com", id: authUserId }), {
          headers: { "content-type": "application/json" },
          status: 200,
        }),
      ),
    );
    const repository: GuardianAccountRepository = {
      findByAuthUserId: vi.fn().mockResolvedValue({
        authUserId,
        id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
        role: "PARENT",
        status: "ACTIVE",
      }),
    };

    await expect(isAuthorizedSupabaseGuardian("a".repeat(40), repository)).resolves.toBe(true);
    expect(repository.findByAuthUserId).toHaveBeenCalledWith(authUserId);
  });

  it("accepts a rotated token only when the refreshed identity remains mapped", async () => {
    vi.stubEnv("SUPABASE_URL", "https://project.supabase.co");
    vi.stubEnv("SUPABASE_ANON_KEY", "focuslab-public-anon-key-for-tests");
    const session = {
      access_token: "b".repeat(40),
      expires_in: 3600,
      refresh_token: "s".repeat(40),
      token_type: "bearer",
      user: { email: "parent@example.com", id: authUserId },
    };
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValueOnce(new Response(JSON.stringify(session), { status: 200 }))
        .mockResolvedValueOnce(
          new Response(JSON.stringify(session.user), {
            headers: { "content-type": "application/json" },
            status: 200,
          }),
        ),
    );
    const repository: GuardianAccountRepository = {
      findByAuthUserId: vi.fn().mockResolvedValue({
        authUserId,
        id: "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee",
        role: "PARENT",
        status: "ACTIVE",
      }),
    };

    const refreshed = await refreshAuthorizedSupabaseGuardian("r".repeat(40), repository);

    expect(refreshed?.identity.email).toBe("parent@example.com");
    expect(refreshed?.session.refresh_token).toBe("s".repeat(40));
  });
});
