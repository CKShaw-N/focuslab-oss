// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { healthResponseSchema } from "@/schemas/health";

import { GET } from "./route";

describe("health endpoint", () => {
  it("returns a validated no-store service status", async () => {
    const response = await GET();
    const body: unknown = await response.json();
    const health = healthResponseSchema.parse(body);

    expect(response.status).toBe(200);
    expect(response.headers.get("cache-control")).toBe("no-store");
    expect(health).toMatchObject({
      service: "focus-learning-platform",
      status: "ok",
      version: "0.1.0",
    });
  });
});
