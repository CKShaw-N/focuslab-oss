// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { afterEach, describe, expect, it, vi } from "vitest";

import { POST } from "./route";

describe("guardian recovery API", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
    vi.unstubAllGlobals();
  });

  it("validates email and returns a non-enumerating response", async () => {
    vi.stubEnv("SUPABASE_URL", "https://project.supabase.co");
    vi.stubEnv("SUPABASE_ANON_KEY", "focuslab-public-anon-key-for-tests");
    vi.stubGlobal("fetch", vi.fn().mockResolvedValue(new Response("{}", { status: 200 })));

    const response = await POST(
      new Request("http://localhost/api/guardian-recovery", {
        body: JSON.stringify({ email: "Parent@Example.com" }),
        headers: { "content-type": "application/json" },
        method: "POST",
      }),
    );
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ accepted: true });
  });

  it("rejects invalid external input", async () => {
    const response = await POST(
      new Request("http://localhost/api/guardian-recovery", {
        body: JSON.stringify({ email: "not-an-email" }),
        headers: { "content-type": "application/json" },
        method: "POST",
      }),
    );
    expect(response.status).toBe(400);
  });
});
