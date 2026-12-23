// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import { createSecurityHeaders } from "./security-headers";

function toHeaderMap(environment: unknown): Map<string, string> {
  return new Map(createSecurityHeaders(environment).map((header) => [header.key, header.value]));
}

describe("security headers", () => {
  it("allows external HTTPS only in the explicit direct-chat policy", () => {
    expect(toHeaderMap("production").get("Content-Security-Policy")).toContain(
      "connect-src 'self' https://nominatim.openstreetmap.org https://tiles.openfreemap.org;",
    );
    const policy = createSecurityHeaders("production", true).find(
      (h) => h.key === "Content-Security-Policy",
    )?.value;
    expect(policy).toContain("connect-src 'self' https:");
    expect(policy).not.toContain("http://localhost");
    expect(policy).toContain("frame-ancestors 'none'");
  });
  it("locks production pages against framing, objects, and insecure transport", () => {
    const headers = toHeaderMap("production");
    const policy = headers.get("Content-Security-Policy");

    expect(headers.get("X-Frame-Options")).toBe("DENY");
    expect(headers.get("X-Content-Type-Options")).toBe("nosniff");
    expect(headers.get("Strict-Transport-Security")).toContain("max-age=31536000");
    expect(policy).toContain("frame-ancestors 'none'");
    expect(policy).toContain("object-src 'none'");
    expect(policy).toContain("upgrade-insecure-requests");
    expect(policy).not.toContain("'unsafe-eval'");
  });

  it("allows video only from this site and Wikimedia Commons uploads", () => {
    expect(toHeaderMap("production").get("Content-Security-Policy")).toContain(
      "media-src 'self' https://upload.wikimedia.org;",
    );
  });

  it("allows the Next.js development evaluator only outside production", () => {
    const headers = toHeaderMap("development");

    expect(headers.get("Content-Security-Policy")).toContain("'unsafe-eval'");
    expect(headers.has("Strict-Transport-Security")).toBe(false);
  });

  it("uses production-safe defaults for an invalid environment", () => {
    expect(toHeaderMap("unexpected").get("Content-Security-Policy")).not.toContain("'unsafe-eval'");
  });
});
