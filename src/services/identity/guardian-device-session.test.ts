// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import {
  GuardianSessionRevocationReason,
  type GuardianDeviceSession,
} from "@/generated/prisma/client";
import { describe, expect, it, vi } from "vitest";

import {
  authorizeGuardianDeviceSession,
  describeGuardianDevice,
  hashGuardianDeviceSessionCredential,
  registerGuardianDeviceSession,
  renameGuardianDeviceSession,
  revokeAllOtherGuardianDeviceSessions,
  revokeRemoteGuardianDeviceSession,
  type GuardianDeviceSessionRepository,
} from "./guardian-device-session";

const userId = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const sessionId = "11111111-2222-4333-8444-555555555555";

function record(overrides: Partial<GuardianDeviceSession> = {}): GuardianDeviceSession {
  return {
    clientFingerprint: "f".repeat(64),
    createdAt: new Date("2026-07-17T00:00:00.000Z"),
    deviceLabel: "Chrome · Windows",
    expiresAt: new Date("2026-08-16T00:00:00.000Z"),
    id: sessionId,
    lastSeenAt: new Date("2026-07-17T00:00:00.000Z"),
    revocationReason: null,
    revokedAt: null,
    tokenHash: "h".repeat(64),
    userId,
    ...overrides,
  };
}

function repository(): GuardianDeviceSessionRepository {
  return {
    create: vi.fn().mockResolvedValue(record()),
    findActive: vi.fn().mockResolvedValue(record()),
    listForUser: vi.fn().mockResolvedValue([record()]),
    renameOwned: vi.fn().mockResolvedValue(true),
    revokeAllOwnedExcept: vi.fn().mockResolvedValue(2),
    revokeByTokenHash: vi.fn().mockResolvedValue(true),
    revokeOwned: vi.fn().mockResolvedValue(true),
    touch: vi.fn().mockResolvedValue(undefined),
  };
}

describe("guardian device session service", () => {
  it("registers an opaque credential while persisting only its digest", async () => {
    const store = repository();
    const request = new Request("http://localhost/api/guardian-session", {
      headers: {
        "user-agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/140.0 Safari/537.36",
      },
    });

    const registered = await registerGuardianDeviceSession(
      userId,
      request,
      store,
      new Date("2026-07-17T00:00:00.000Z"),
    );

    expect(registered?.credential).toMatch(/^[A-Za-z0-9_-]{43}$/u);
    const create = vi.mocked(store.create);
    expect(create).toHaveBeenCalledOnce();
    const input = create.mock.calls[0]?.[0];
    expect(input?.deviceLabel).toBe("Chrome · Windows");
    expect(input?.tokenHash).toHaveLength(64);
    expect(input?.tokenHash).not.toBe(registered?.credential);
    expect(input?.expiresAt.toISOString()).toBe("2026-08-16T00:00:00.000Z");
  });

  it("validates and periodically touches an active registered session", async () => {
    const store = repository();
    const credential = "a".repeat(43);
    const active = await authorizeGuardianDeviceSession(
      userId,
      credential,
      store,
      new Date("2026-07-17T00:10:00.000Z"),
    );

    expect(active?.id).toBe(sessionId);
    expect(store.findActive).toHaveBeenCalledWith({
      now: new Date("2026-07-17T00:10:00.000Z"),
      tokenHash: hashGuardianDeviceSessionCredential(credential),
      userId,
    });
    expect(store.touch).toHaveBeenCalledWith(sessionId, new Date("2026-07-17T00:10:00.000Z"));
  });

  it("does not allow the remote-revoke action to target the current device", async () => {
    const store = repository();
    const outcome = await revokeRemoteGuardianDeviceSession(userId, sessionId, sessionId, store);

    expect(outcome).toBe("current-session");
    expect(store.revokeOwned).not.toHaveBeenCalled();
  });

  it("revokes another session only through an owner-scoped repository write", async () => {
    const store = repository();
    const targetId = "22222222-3333-4444-8555-666666666666";
    const now = new Date("2026-07-17T01:00:00.000Z");
    const outcome = await revokeRemoteGuardianDeviceSession(
      userId,
      sessionId,
      targetId,
      store,
      now,
    );

    expect(outcome).toBe("revoked");
    expect(store.revokeOwned).toHaveBeenCalledWith({
      now,
      reason: GuardianSessionRevocationReason.REMOTE,
      sessionId: targetId,
      userId,
    });
  });

  it("renames only an active owner-scoped device using a validated label", async () => {
    const store = repository();
    const now = new Date("2026-07-17T01:00:00.000Z");
    const outcome = await renameGuardianDeviceSession(
      userId,
      sessionId,
      "  家庭平板  ",
      store,
      now,
    );

    expect(outcome).toBe("renamed");
    expect(store.renameOwned).toHaveBeenCalledWith({
      deviceLabel: "家庭平板",
      now,
      sessionId,
      userId,
    });
  });

  it("revokes all active owner devices except the current session", async () => {
    const store = repository();
    const now = new Date("2026-07-17T01:00:00.000Z");
    const count = await revokeAllOtherGuardianDeviceSessions(userId, sessionId, store, now);

    expect(count).toBe(2);
    expect(store.revokeAllOwnedExcept).toHaveBeenCalledWith({
      currentSessionId: sessionId,
      now,
      reason: GuardianSessionRevocationReason.REMOTE,
      userId,
    });
  });

  it("derives a privacy-preserving label and fingerprint from validated headers", () => {
    const descriptor = describeGuardianDevice(
      new Request("http://localhost", {
        headers: { "user-agent": "Mozilla/5.0 (iPhone) AppleWebKit/605.1 Safari/605.1" },
      }),
    );

    expect(descriptor.deviceLabel).toBe("Safari · iPhone");
    expect(descriptor.clientFingerprint).toMatch(/^[a-f0-9]{64}$/u);
  });
});
