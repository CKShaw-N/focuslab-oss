// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { afterEach, describe, expect, it, vi } from "vitest";

import {
  getSupabaseAuthUser,
  readSupabaseAuthConfiguration,
  refreshSupabaseSession,
  requestSupabasePasswordRecovery,
  signInWithSupabasePassword,
  updateSupabasePassword,
  type SupabaseAuthConfiguration,
} from "./supabase-auth";

const configuration: SupabaseAuthConfiguration = {
  anonKey: "focuslab-public-anon-key-for-tests",
  redirectUrl: "https://focuslab.example/auth/reset",
  url: "https://project.supabase.co",
};

const user = {
  email: "parent@example.com",
  id: "11111111-2222-4333-8444-555555555555",
};

describe("Supabase Auth adapter", () => {
  afterEach(() => vi.unstubAllEnvs());

  it("validates and normalizes server-only configuration", () => {
    expect(
      readSupabaseAuthConfiguration({
        SUPABASE_ANON_KEY: configuration.anonKey,
        SUPABASE_AUTH_REDIRECT_URL: configuration.redirectUrl,
        SUPABASE_URL: "https://project.supabase.co/",
      }),
    ).toEqual(configuration);
    expect(readSupabaseAuthConfiguration({ SUPABASE_URL: "not-a-url" })).toBeNull();
  });

  it("signs in with a validated password response", async () => {
    const authFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          access_token: "a".repeat(40),
          expires_in: 3600,
          refresh_token: "r".repeat(40),
          token_type: "bearer",
          user,
        }),
        { headers: { "content-type": "application/json" }, status: 200 },
      ),
    );

    const result = await signInWithSupabasePassword(
      configuration,
      { email: "parent@example.com", password: "valid-password" },
      authFetch,
    );

    expect(result.success).toBe(true);
    expect(authFetch).toHaveBeenCalledWith(
      "https://project.supabase.co/auth/v1/token?grant_type=password",
      expect.objectContaining({ method: "POST" }),
    );
  });

  it("rotates a validated refresh token through the Supabase token endpoint", async () => {
    const authFetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          access_token: "b".repeat(40),
          expires_in: 3600,
          refresh_token: "s".repeat(40),
          token_type: "bearer",
          user,
        }),
        { headers: { "content-type": "application/json" }, status: 200 },
      ),
    );

    const result = await refreshSupabaseSession(configuration, "r".repeat(40), authFetch);

    expect(result.success).toBe(true);
    expect(authFetch).toHaveBeenCalledWith(
      "https://project.supabase.co/auth/v1/token?grant_type=refresh_token",
      expect.objectContaining({
        body: JSON.stringify({ refresh_token: "r".repeat(40) }),
        method: "POST",
      }),
    );
  });

  it("validates the remote user and sends recovery without account enumeration", async () => {
    const userFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(user), {
        headers: { "content-type": "application/json" },
        status: 200,
      }),
    );
    const authUser = await getSupabaseAuthUser(configuration, "a".repeat(40), userFetch);
    expect(authUser).toEqual({ data: user, success: true });

    const recoveryFetch = vi.fn().mockResolvedValue(new Response("{}", { status: 200 }));
    const recovery = await requestSupabasePasswordRecovery(
      configuration,
      "parent@example.com",
      recoveryFetch,
    );
    expect(recovery).toEqual({ data: null, success: true });
    const endpoint = recoveryFetch.mock.calls[0]?.[0];
    expect(String(endpoint)).toContain("redirect_to=https%3A%2F%2Ffocuslab.example%2Fauth%2Freset");
  });

  it("fails closed when Supabase returns malformed data", async () => {
    const authFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ access_token: "unsafe" }), {
        headers: { "content-type": "application/json" },
        status: 200,
      }),
    );
    const result = await signInWithSupabasePassword(
      configuration,
      { email: "parent@example.com", password: "valid-password" },
      authFetch,
    );
    expect(result).toEqual({ code: "invalid_auth_response", success: false });
  });

  it("updates a password only with a validated recovery access token", async () => {
    const authFetch = vi.fn().mockResolvedValue(
      new Response(JSON.stringify(user), {
        headers: { "content-type": "application/json" },
        status: 200,
      }),
    );
    const result = await updateSupabasePassword(
      configuration,
      { accessToken: "a".repeat(40), password: "new-valid-password" },
      authFetch,
    );

    expect(result).toEqual({ data: user, success: true });
    expect(authFetch).toHaveBeenCalledWith(
      "https://project.supabase.co/auth/v1/user",
      expect.objectContaining({
        body: JSON.stringify({ password: "new-valid-password" }),
        method: "PUT",
      }),
    );
    const options = authFetch.mock.calls[0]?.[1] as RequestInit | undefined;
    expect(new Headers(options?.headers).get("authorization")).toBe(`Bearer ${"a".repeat(40)}`);
  });
});
