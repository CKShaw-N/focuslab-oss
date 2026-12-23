// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, test, type Page } from "@playwright/test";

const currentSessionId = "11111111-2222-4333-8444-555555555555";
const eventId = "22222222-3333-4444-8555-666666666666";

async function useGuardianRole(page: Page): Promise<void> {
  const response = await page.request.put("/api/mock-session", { data: { role: "parent" } });
  expect(response.ok()).toBe(true);
}

test("a guardian reviews and acknowledges an account security notification", async ({ page }) => {
  await useGuardianRole(page);
  let acknowledgedAt: string | null = null;

  await page.route("**/api/guardian-session", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      json: {
        account: { email: "parent@example.com", role: "PARENT" },
        authenticated: true,
        deviceSessionId: currentSessionId,
        mode: "production",
        refreshAvailable: true,
      },
    });
  });
  await page.route("**/api/guardian-device-sessions", async (route) => {
    await route.fulfill({
      contentType: "application/json",
      json: { currentSessionId, sessions: [] },
    });
  });
  await page.route("**/api/guardian-security-events**", async (route) => {
    if (route.request().method() === "PATCH") {
      expect(route.request().postDataJSON()).toEqual({ eventId });
      acknowledgedAt = "2026-07-17T13:00:00.000Z";
      await route.fulfill({ contentType: "application/json", json: { acknowledgedCount: 1 } });
      return;
    }
    await route.fulfill({
      contentType: "application/json",
      json: {
        events: [
          {
            acknowledgedAt,
            action: "guardian-device-session-created",
            archivedAt: null,
            description: "Chrome · Windows 已建立新的监护人登录会话。",
            id: eventId,
            occurredAt: "2026-07-17T12:00:00.000Z",
            severity: "warning",
            title: "新设备登录",
          },
        ],
        page: 1,
        pageSize: 5,
        preference: { minimumSeverity: "info" },
        totalCount: 1,
        totalPages: 1,
        unreadCount: acknowledgedAt ? 0 : 1,
        view: "active",
      },
    });
  });

  await page.goto("/parent/account");

  await expect(page.getByRole("heading", { name: "账户安全动态" })).toBeVisible();
  await expect(page.getByText("Chrome · Windows 已建立新的监护人登录会话。")).toBeVisible();
  await page.getByRole("button", { name: "将“新设备登录”标为已读" }).click();
  await expect(page.getByText("已读", { exact: true })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "安全动态已标记为已读" })).toBeVisible();
});
