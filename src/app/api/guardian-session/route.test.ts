// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { afterEach, describe, expect, it, vi } from "vitest";

import { createGuardianPasswordHash } from "@/services/identity/guardian-session";

import { DELETE, POST } from "./route";

const password = "focuslab-guardian-password";

describe("guardian session API", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("sets a secure server-only session after password verification", async () => {
    vi.stubEnv(
      "FOCUSLAB_GUARDIAN_PASSWORD_HASH",
      createGuardianPasswordHash(password, new Uint8Array(16).fill(9)),
    );
    vi.stubEnv(
      "FOCUSLAB_GUARDIAN_SESSION_SECRET",
      "focuslab-test-session-secret-with-32-characters",
    );

    const response = await POST(
      new Request("http://localhost/api/guardian-session", {
        body: JSON.stringify({ password }),
        headers: { "content-type": "application/json" },
        method: "POST",
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ authenticated: true });
    expect(response.headers.get("set-cookie")).toContain("HttpOnly");
    expect(response.headers.get("set-cookie")).toContain("SameSite=strict");
  });

  it("rejects invalid input, wrong passwords and missing configuration", async () => {
    const invalid = await POST(
      new Request("http://localhost/api/guardian-session", {
        body: JSON.stringify({ password: "short" }),
        headers: { "content-type": "application/json" },
        method: "POST",
      }),
    );
    expect(invalid.status).toBe(400);

    vi.stubEnv(
      "FOCUSLAB_GUARDIAN_PASSWORD_HASH",
      createGuardianPasswordHash(password, new Uint8Array(16).fill(2)),
    );
    vi.stubEnv(
      "FOCUSLAB_GUARDIAN_SESSION_SECRET",
      "focuslab-test-session-secret-with-32-characters",
    );
    const wrong = await POST(
      new Request("http://localhost/api/guardian-session", {
        body: JSON.stringify({ password: "incorrect-password" }),
        headers: { "content-type": "application/json" },
        method: "POST",
      }),
    );
    expect(wrong.status).toBe(401);

    vi.unstubAllEnvs();
    const missing = await POST(
      new Request("http://localhost/api/guardian-session", {
        body: JSON.stringify({ password }),
        headers: { "content-type": "application/json" },
        method: "POST",
      }),
    );
    expect(missing.status).toBe(503);
  });

  it("clears the guardian session cookie", async () => {
    const response = await DELETE();
    expect(await response.json()).toEqual({ authenticated: false });
    expect(response.headers.get("set-cookie")).toContain("Max-Age=0");
  });

  it("rejects the shared migration password when production fallback is disabled", async () => {
    vi.stubEnv("FOCUSLAB_ALLOW_LOCAL_GUARDIAN_LOGIN", "false");
    const response = await POST(
      new Request("http://localhost/api/guardian-session", {
        body: JSON.stringify({ password }),
        headers: { "content-type": "application/json" },
        method: "POST",
      }),
    );

    expect(response.status).toBe(403);
    expect(await response.json()).toEqual({
      error: "正式环境必须使用邮箱与个人密码进入监护人中心",
    });
  });
});

