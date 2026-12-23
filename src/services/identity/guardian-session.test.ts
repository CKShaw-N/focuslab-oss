// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it } from "vitest";

import {
  createGuardianPasswordHash,
  createGuardianSessionToken,
  isLocalGuardianLoginEnabled,
  readGuardianSessionConfiguration,
  verifyGuardianPassword,
  verifyGuardianSessionToken,
} from "./guardian-session";

const password = "focuslab-guardian-password";
const secret = "focuslab-test-session-secret-with-32-characters";

describe("guardian credentials", () => {
  it("hashes and verifies a guardian password without retaining plaintext", () => {
    const hash = createGuardianPasswordHash(password, new Uint8Array(16).fill(7));

    expect(hash).not.toContain(password);
    expect(verifyGuardianPassword(password, hash)).toBe(true);
    expect(verifyGuardianPassword("incorrect-password", hash)).toBe(false);
    expect(verifyGuardianPassword(password, "unsafe-hash")).toBe(false);
  });

  it("signs expiring guardian sessions and rejects tampering", () => {
    const token = createGuardianSessionToken(secret, 1_000);

    expect(verifyGuardianSessionToken(token, secret, 2_000)).toBe(true);
    expect(verifyGuardianSessionToken(`${token}x`, secret, 2_000)).toBe(false);
    expect(verifyGuardianSessionToken(token, secret, 30_000_000)).toBe(false);
  });

  it("fails closed when server credentials are incomplete", () => {
    const hash = createGuardianPasswordHash(password, new Uint8Array(16).fill(3));
    expect(
      readGuardianSessionConfiguration({
        FOCUSLAB_GUARDIAN_PASSWORD_HASH: hash,
        FOCUSLAB_GUARDIAN_SESSION_SECRET: secret,
      }),
    ).toEqual({ passwordHash: hash, sessionSecret: secret });
    expect(readGuardianSessionConfiguration({})).toBeNull();
  });

  it("disables the migration password by default in production", () => {
    expect(isLocalGuardianLoginEnabled({ NODE_ENV: "development" })).toBe(true);
    expect(isLocalGuardianLoginEnabled({ NODE_ENV: "production" })).toBe(false);
    expect(
      isLocalGuardianLoginEnabled({
        FOCUSLAB_ALLOW_LOCAL_GUARDIAN_LOGIN: "true",
        NODE_ENV: "production",
      }),
    ).toBe(true);
    expect(
      isLocalGuardianLoginEnabled({
        FOCUSLAB_ALLOW_LOCAL_GUARDIAN_LOGIN: "false",
        NODE_ENV: "development",
      }),
    ).toBe(false);
  });
});
