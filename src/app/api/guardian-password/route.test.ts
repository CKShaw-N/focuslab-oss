// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { beforeEach, describe, expect, it, vi } from "vitest";

const auth = vi.hoisted(() => ({ update: vi.fn() }));

vi.mock("@/services/identity/supabase-auth", () => ({
  readSupabaseAuthConfiguration: vi.fn().mockReturnValue({
    anonKey: "focuslab-public-anon-key-for-tests",
    url: "https://project.supabase.co",
  }),
  updateSupabasePassword: auth.update,
}));

import { POST } from "./route";

describe("guardian password reset API", () => {
  beforeEach(() => auth.update.mockReset());

  it("updates a password using a recovery token", async () => {
    auth.update.mockResolvedValue({
      data: { email: "parent@example.com", id: "11111111-2222-4333-8444-555555555555" },
      success: true,
    });
    const response = await POST(
      new Request("http://localhost/api/guardian-password", {
        body: JSON.stringify({ accessToken: "a".repeat(40), password: "new-valid-password" }),
        headers: { "content-type": "application/json" },
        method: "POST",
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ updated: true });
  });

  it("rejects invalid input and expired recovery tokens", async () => {
    const invalid = await POST(
      new Request("http://localhost/api/guardian-password", {
        body: JSON.stringify({ accessToken: "short", password: "short" }),
        headers: { "content-type": "application/json" },
        method: "POST",
      }),
    );
    expect(invalid.status).toBe(400);

    auth.update.mockResolvedValue({ code: "bad_jwt", success: false });
    const expired = await POST(
      new Request("http://localhost/api/guardian-password", {
        body: JSON.stringify({ accessToken: "a".repeat(40), password: "new-valid-password" }),
        headers: { "content-type": "application/json" },
        method: "POST",
      }),
    );
    expect(expired.status).toBe(401);
  });
});
