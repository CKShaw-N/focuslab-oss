// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { afterEach, describe, expect, it, vi } from "vitest";

import { GET, PUT } from "./route";

describe("mock session production boundary", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("forces the child role and disables switching in production", async () => {
    vi.stubEnv("NODE_ENV", "production");

    const response = await GET();

    expect(await response.json()).toEqual({ enabled: false, role: "child" });
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("does not accept role changes in production", async () => {
    vi.stubEnv("NODE_ENV", "production");

    const response = await PUT(
      new Request("https://focuslab.example/api/mock-session", {
        body: JSON.stringify({ role: "admin" }),
        headers: { "content-type": "application/json" },
        method: "PUT",
      }),
    );

    expect(response.status).toBe(404);
  });
});
