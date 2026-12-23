// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

const currentSessionId = "11111111-2222-4333-8444-555555555555";
const otherSessionId = "22222222-3333-4444-8555-666666666666";
const userId = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";

const state = vi.hoisted(() => ({
  authorized: vi.fn(),
  list: vi.fn(),
  rename: vi.fn(),
  revoke: vi.fn(),
  revokeAll: vi.fn(),
}));

vi.mock("next/headers", () => ({
  cookies: vi.fn().mockResolvedValue({
    get: (name: string) =>
      name === "focuslab_auth_access"
        ? { value: "a".repeat(40) }
        : name === "focuslab_device_session"
          ? { value: "d".repeat(43) }
          : undefined,
  }),
}));

vi.mock("@/services/identity/guardian-device-session", () => ({
  clearGuardianDeviceSessionCookie: vi.fn(),
  GUARDIAN_DEVICE_SESSION_COOKIE: "focuslab_device_session",
  PostgresqlGuardianDeviceSessionRepository: class {
    listForUser = state.list;
  },
  renameGuardianDeviceSession: state.rename,
  revokeAllOtherGuardianDeviceSessions: state.revokeAll,
  revokeRemoteGuardianDeviceSession: state.revoke,
}));

vi.mock("@/services/identity/production-guardian-session", () => ({
  clearProductionGuardianSessionCookies: vi.fn(),
  getAuthorizedProductionGuardianSession: state.authorized,
  PRODUCTION_GUARDIAN_ACCESS_COOKIE: "focuslab_auth_access",
}));

import { DELETE, GET, PATCH } from "./route";

function session(id: string, overrides: Record<string, unknown> = {}) {
  return {
    clientFingerprint: "f".repeat(64),
    createdAt: new Date("2026-07-17T00:00:00.000Z"),
    deviceLabel: "Chrome · Windows",
    expiresAt: new Date("2026-08-16T00:00:00.000Z"),
    id,
    lastSeenAt: new Date("2026-07-17T01:00:00.000Z"),
    revocationReason: null,
    revokedAt: null,
    tokenHash: "f".repeat(64),
    userId,
    ...overrides,
  };
}

describe("guardian device sessions API", () => {
  beforeEach(() => {
    vi.useFakeTimers({ toFake: ["Date"] });
    vi.setSystemTime(new Date("2026-07-17T03:00:00.000Z"));
    state.authorized.mockReset();
    state.list.mockReset();
    state.rename.mockReset();
    state.revoke.mockReset();
    state.revokeAll.mockReset();
    state.authorized.mockResolvedValue({
      deviceSession: { id: currentSessionId },
      identity: { account: { id: userId } },
    });
  });
  afterEach(() => vi.useRealTimers());

  it("returns only safe device summaries and identifies the current device", async () => {
    state.list.mockResolvedValue([
      session(currentSessionId),
      session(otherSessionId, {
        revocationReason: "REMOTE",
        revokedAt: new Date("2026-07-17T02:00:00.000Z"),
      }),
    ]);

    const response = await GET();
    const body: unknown = await response.json();

    expect(response.status).toBe(200);
    expect(body).toMatchObject({
      currentSessionId,
      sessions: [
        { current: true, id: currentSessionId, status: "ACTIVE" },
        { current: false, id: otherSessionId, status: "REVOKED" },
      ],
    });
    expect(JSON.stringify(body)).not.toContain("tokenHash");
    expect(JSON.stringify(body)).not.toContain("clientFingerprint");
  });

  it("remotely revokes an owner-scoped non-current device", async () => {
    state.revoke.mockResolvedValue("revoked");

    const response = await DELETE(
      new Request("http://localhost/api/guardian-device-sessions", {
        body: JSON.stringify({ sessionId: otherSessionId }),
        headers: { "content-type": "application/json" },
        method: "DELETE",
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ revoked: true });
    expect(state.revoke).toHaveBeenCalledWith(userId, currentSessionId, otherSessionId);
  });

  it("rejects malformed external session identifiers before repository access", async () => {
    const response = await DELETE(
      new Request("http://localhost/api/guardian-device-sessions", {
        body: JSON.stringify({ sessionId: "not-a-uuid" }),
        headers: { "content-type": "application/json" },
        method: "DELETE",
      }),
    );

    expect(response.status).toBe(400);
    expect(state.revoke).not.toHaveBeenCalled();
  });

  it("renames an owner-scoped active device with validated input", async () => {
    state.rename.mockResolvedValue("renamed");

    const response = await PATCH(
      new Request("http://localhost/api/guardian-device-sessions", {
        body: JSON.stringify({ deviceLabel: "家庭平板", sessionId: otherSessionId }),
        headers: { "content-type": "application/json" },
        method: "PATCH",
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({
      deviceLabel: "家庭平板",
      renamed: true,
      sessionId: otherSessionId,
    });
    expect(state.rename).toHaveBeenCalledWith(userId, otherSessionId, "家庭平板");
  });

  it("rejects unsafe device labels before repository access", async () => {
    const response = await PATCH(
      new Request("http://localhost/api/guardian-device-sessions", {
        body: JSON.stringify({ deviceLabel: "bad\u0000label", sessionId: otherSessionId }),
        headers: { "content-type": "application/json" },
        method: "PATCH",
      }),
    );

    expect(response.status).toBe(400);
    expect(state.rename).not.toHaveBeenCalled();
  });

  it("revokes all active devices except the current session", async () => {
    state.revokeAll.mockResolvedValue(3);

    const response = await DELETE(
      new Request("http://localhost/api/guardian-device-sessions", {
        body: JSON.stringify({ scope: "other-active" }),
        headers: { "content-type": "application/json" },
        method: "DELETE",
      }),
    );

    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ revokedCount: 3 });
    expect(state.revokeAll).toHaveBeenCalledWith(userId, currentSessionId);
  });
});
