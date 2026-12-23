// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { describe, expect, it, vi } from "vitest";

import type {
  GuardianSecurityEventRecord,
  GuardianSecurityEventRepository,
} from "./guardian-security-event";
import {
  acknowledgeGuardianSecurityEvents,
  archiveGuardianSecurityEvent,
  listGuardianSecurityEvents,
  restoreGuardianSecurityEvent,
  updateGuardianSecurityNotificationPreference,
} from "./guardian-security-event";

const userId = "aaaaaaaa-bbbb-4ccc-8ddd-eeeeeeeeeeee";
const eventId = "11111111-2222-4333-8444-555555555555";

function repository(
  records: readonly GuardianSecurityEventRecord[],
): GuardianSecurityEventRepository {
  return {
    acknowledgeAllOwned: vi.fn().mockResolvedValue(2),
    acknowledgeOwned: vi.fn().mockResolvedValue(true),
    archiveOwned: vi.fn().mockResolvedValue(true),
    getPreference: vi.fn().mockResolvedValue({ minimumSeverity: "info" }),
    listOwned: vi.fn().mockResolvedValue({
      records,
      totalCount: records.length,
      unreadCount: records.filter((record) => record.acknowledgedAt === null).length,
    }),
    restoreOwned: vi.fn().mockResolvedValue(true),
    savePreference: vi
      .fn()
      .mockImplementation((_userId: string, preference: unknown) => preference),
  };
}

describe("guardian security events", () => {
  it("maps supported records to safe severity-aware summaries", async () => {
    const result = await listGuardianSecurityEvents(
      userId,
      repository([
        {
          acknowledgedAt: null,
          action: "guardian-device-session-created",
          archivedAt: null,
          id: eventId,
          metadata: { deviceLabel: "Chrome · Windows", secret: "must-not-leak" },
          occurredAt: new Date("2026-07-17T12:00:00.000Z"),
          securitySeverity: "WARNING",
        },
        {
          acknowledgedAt: new Date("2026-07-17T12:20:00.000Z"),
          action: "guardian-device-renamed",
          archivedAt: null,
          id: "22222222-3333-4444-8555-666666666666",
          metadata: { from: "旧名称", to: "家庭电脑" },
          occurredAt: new Date("2026-07-17T12:10:00.000Z"),
          securitySeverity: "INFO",
        },
        {
          acknowledgedAt: null,
          action: "unrelated-admin-action",
          archivedAt: null,
          id: "33333333-4444-4555-8666-777777777777",
          metadata: null,
          occurredAt: new Date("2026-07-17T12:30:00.000Z"),
          securitySeverity: "CRITICAL",
        },
      ]),
    );

    expect(result).toMatchObject({
      page: 1,
      pageSize: 5,
      preference: { minimumSeverity: "info" },
      totalCount: 3,
      totalPages: 1,
      unreadCount: 2,
      view: "active",
    });
    expect(result.events).toEqual([
      expect.objectContaining({
        acknowledgedAt: null,
        description: "Chrome · Windows 已建立新的监护人登录会话。",
        severity: "warning",
        title: "新设备登录",
      }),
      expect.objectContaining({
        description: "“旧名称”已重命名为“家庭电脑”。",
        severity: "info",
        title: "设备名称已更新",
      }),
    ]);
    expect(JSON.stringify(result)).not.toContain("must-not-leak");
  });

  it("applies the saved severity threshold and server pagination", async () => {
    const store = repository([]);
    vi.mocked(store.getPreference).mockResolvedValue({ minimumSeverity: "warning" });

    await listGuardianSecurityEvents(userId, store, {
      page: 2,
      pageSize: 5,
      view: "archived",
    });

    expect(store.listOwned).toHaveBeenCalledWith(userId, {
      archived: true,
      page: 2,
      pageSize: 5,
      severities: ["warning", "critical"],
    });
  });

  it("acknowledges, archives, and restores only validated owned events", async () => {
    const store = repository([]);
    const now = new Date("2026-07-17T13:00:00.000Z");

    await expect(acknowledgeGuardianSecurityEvents(userId, { eventId }, store, now)).resolves.toBe(
      1,
    );
    await expect(
      acknowledgeGuardianSecurityEvents(userId, { scope: "all" }, store, now),
    ).resolves.toBe(2);
    await expect(archiveGuardianSecurityEvent(userId, eventId, store, now)).resolves.toBe(true);
    await expect(restoreGuardianSecurityEvent(userId, eventId, store)).resolves.toBe(true);
    expect(store.acknowledgeOwned).toHaveBeenCalledWith(eventId, userId, now);
    expect(store.archiveOwned).toHaveBeenCalledWith(eventId, userId, now);
    expect(store.restoreOwned).toHaveBeenCalledWith(eventId, userId);
  });

  it("stores a validated minimum severity without changing audit records", async () => {
    const store = repository([]);

    await expect(
      updateGuardianSecurityNotificationPreference(userId, { minimumSeverity: "critical" }, store),
    ).resolves.toEqual({ minimumSeverity: "critical" });
    await expect(
      updateGuardianSecurityNotificationPreference(
        userId,
        { minimumSeverity: "unsupported" } as never,
        store,
      ),
    ).resolves.toBeNull();
    expect(store.savePreference).toHaveBeenCalledTimes(1);
  });

  it("rejects invalid identifiers before repository access", async () => {
    const store = repository([]);

    await expect(
      acknowledgeGuardianSecurityEvents(userId, { eventId: "not-a-uuid" }, store),
    ).resolves.toBe(0);
    await expect(listGuardianSecurityEvents("not-a-user", store)).resolves.toMatchObject({
      events: [],
      unreadCount: 0,
    });
    expect(store.acknowledgeOwned).not.toHaveBeenCalled();
    expect(store.listOwned).not.toHaveBeenCalled();
  });
});
