// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { beforeEach, describe, expect, it, vi } from "vitest";

const userId = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const eventId = "11111111-2222-4333-8444-555555555555";

const state = vi.hoisted(() => ({
  acknowledge: vi.fn(),
  archive: vi.fn(),
  authorized: vi.fn(),
  list: vi.fn(),
  restore: vi.fn(),
  updatePreference: vi.fn(),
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
}));

vi.mock("@/services/identity/guardian-security-event", () => ({
  acknowledgeGuardianSecurityEvents: state.acknowledge,
  archiveGuardianSecurityEvent: state.archive,
  listGuardianSecurityEvents: state.list,
  restoreGuardianSecurityEvent: state.restore,
  updateGuardianSecurityNotificationPreference: state.updatePreference,
}));

vi.mock("@/services/identity/production-guardian-session", () => ({
  clearProductionGuardianSessionCookies: vi.fn(),
  getAuthorizedProductionGuardianSession: state.authorized,
  PRODUCTION_GUARDIAN_ACCESS_COOKIE: "focuslab_auth_access",
}));

import { GET, PATCH, PUT } from "./route";

describe("guardian security events API", () => {
  beforeEach(() => {
    Object.values(state).forEach((mock) => mock.mockReset());
    state.authorized.mockResolvedValue({ identity: { account: { id: userId } } });
  });

  it("returns a validated owner-scoped page", async () => {
    state.list.mockResolvedValue({ events: [], unreadCount: 0 });

    const response = await GET(
      new Request("http://localhost/api/guardian-security-events?page=2&pageSize=5&view=archived"),
    );

    expect(response.status).toBe(200);
    expect(state.list).toHaveBeenCalledWith(userId, undefined, {
      page: 2,
      pageSize: 5,
      view: "archived",
    });
  });

  it("rejects unknown query parameters", async () => {
    const response = await GET(
      new Request("http://localhost/api/guardian-security-events?ownerId=another-user"),
    );

    expect(response.status).toBe(400);
    expect(state.list).not.toHaveBeenCalled();
  });

  it("acknowledges and archives validated owned events", async () => {
    state.acknowledge.mockResolvedValue(1);
    state.archive.mockResolvedValue(true);

    const acknowledgeResponse = await PATCH(
      new Request("http://localhost/api/guardian-security-events", {
        body: JSON.stringify({ eventId }),
        headers: { "content-type": "application/json" },
        method: "PATCH",
      }),
    );
    const archiveResponse = await PATCH(
      new Request("http://localhost/api/guardian-security-events", {
        body: JSON.stringify({ archiveEventId: eventId }),
        headers: { "content-type": "application/json" },
        method: "PATCH",
      }),
    );

    expect(await acknowledgeResponse.json()).toEqual({ acknowledgedCount: 1 });
    expect(await archiveResponse.json()).toEqual({ affectedCount: 1, operation: "archive" });
    expect(state.archive).toHaveBeenCalledWith(userId, eventId);
  });

  it("saves only validated notification preferences", async () => {
    state.updatePreference.mockResolvedValue({ minimumSeverity: "warning" });

    const response = await PUT(
      new Request("http://localhost/api/guardian-security-events", {
        body: JSON.stringify({ minimumSeverity: "warning" }),
        headers: { "content-type": "application/json" },
        method: "PUT",
      }),
    );

    expect(await response.json()).toEqual({ minimumSeverity: "warning" });
    expect(state.updatePreference).toHaveBeenCalledWith(userId, { minimumSeverity: "warning" });
  });

  it("rejects malformed mutations before repository access", async () => {
    const response = await PATCH(
      new Request("http://localhost/api/guardian-security-events", {
        body: JSON.stringify({ archiveEventId: "not-a-uuid" }),
        headers: { "content-type": "application/json" },
        method: "PATCH",
      }),
    );

    expect(response.status).toBe(400);
    expect(state.archive).not.toHaveBeenCalled();
  });

  it("clears access when the device session is no longer authorized", async () => {
    state.authorized.mockResolvedValue(null);

    const response = await GET(new Request("http://localhost/api/guardian-security-events"));

    expect(response.status).toBe(401);
    expect(await response.json()).toEqual({ error: "设备会话已失效，请重新登录" });
    expect(state.list).not.toHaveBeenCalled();
  });
});
