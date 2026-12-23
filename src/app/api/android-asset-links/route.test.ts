// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { afterEach, describe, expect, it, vi } from "vitest";

import { ANDROID_DEFAULT_PACKAGE, GET, readAndroidAssetLinks } from "./route";

const fingerprint = Array.from({ length: 32 }, () => "ab").join(":");

describe("android asset links", () => {
  afterEach(() => {
    vi.unstubAllEnvs();
  });

  it("returns 404 until a signing certificate fingerprint is configured", async () => {
    vi.stubEnv("FOCUSLAB_ANDROID_CERT_SHA256", "");
    const response = GET();

    expect(response.status).toBe(404);
    expect(response.headers.get("cache-control")).toBe("no-store");
  });

  it("lists the app package and every valid fingerprint", async () => {
    vi.stubEnv("FOCUSLAB_ANDROID_CERT_SHA256", `${fingerprint}, not-a-fingerprint`);
    const response = GET();
    const body: unknown = await response.json();

    expect(response.status).toBe(200);
    expect(body).toEqual([
      {
        relation: ["delegate_permission/common.handle_all_urls"],
        target: {
          namespace: "android_app",
          package_name: ANDROID_DEFAULT_PACKAGE,
          sha256_cert_fingerprints: [fingerprint.toUpperCase()],
        },
      },
    ]);
  });

  it("rejects an invalid package name", () => {
    expect(
      readAndroidAssetLinks({
        FOCUSLAB_ANDROID_CERT_SHA256: fingerprint,
        FOCUSLAB_ANDROID_PACKAGE: "not a package",
      }),
    ).toBeNull();
  });
});
