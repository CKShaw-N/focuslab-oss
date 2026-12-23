// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, test, type Page } from "@playwright/test";

async function useGuardianRole(page: Page): Promise<void> {
  const response = await page.request.put("/api/mock-session", { data: { role: "parent" } });
  expect(response.ok()).toBe(true);
}

const currentSessionId = "11111111-2222-4333-8444-555555555555";
const otherSessionId = "22222222-3333-4444-8555-666666666666";

function deviceSession(id: string, current: boolean, revoked: boolean) {
  return {
    createdAt: "2026-07-17T00:00:00.000Z",
    current,
    deviceLabel: current ? "Chrome · Windows" : "Safari · iPhone",
    expiresAt: "2026-08-16T00:00:00.000Z",
    id,
    lastSeenAt: "2026-07-17T01:00:00.000Z",
    revocationReason: revoked ? "REMOTE" : null,
    revokedAt: revoked ? "2026-07-17T02:00:00.000Z" : null,
    status: revoked ? "REVOKED" : "ACTIVE",
  };
}

test("a guardian reviews devices and remotely exits a non-current session", async ({ page }) => {
  await useGuardianRole(page);
  let revoked = false;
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
    if (route.request().method() === "DELETE") {
      expect(route.request().postDataJSON()).toEqual({ sessionId: otherSessionId });
      revoked = true;
      await route.fulfill({ contentType: "application/json", json: { revoked: true } });
      return;
    }
    await route.fulfill({
      contentType: "application/json",
      json: {
        currentSessionId,
        sessions: [
          deviceSession(currentSessionId, true, false),
          deviceSession(otherSessionId, false, revoked),
        ],
      },
    });
  });

  await page.goto("/parent/account");

  await expect(page.getByText("Chrome · Windows")).toBeVisible();
  await expect(page.getByText("Safari · iPhone")).toBeVisible();
  await expect(page.getByText("当前设备", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "退出此设备" }).click();
  await page.getByRole("button", { name: "确认退出" }).click();
  await expect(page.getByText("已远程退出")).toBeVisible();
  await expect(page.getByText("指定设备已退出；它的登录记录仍会保留。")).toBeVisible();
});
