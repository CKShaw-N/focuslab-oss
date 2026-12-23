// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, test, type Page } from "@playwright/test";

const currentSessionId = "11111111-2222-4333-8444-555555555555";
const otherSessionId = "22222222-3333-4444-8555-666666666666";

async function useGuardianRole(page: Page): Promise<void> {
  const response = await page.request.put("/api/mock-session", { data: { role: "parent" } });
  expect(response.ok()).toBe(true);
}

function deviceSession(id: string, current: boolean, deviceLabel: string, revoked: boolean) {
  return {
    createdAt: "2026-07-17T00:00:00.000Z",
    current,
    deviceLabel,
    expiresAt: "2026-08-16T00:00:00.000Z",
    id,
    lastSeenAt: "2026-07-17T01:00:00.000Z",
    revocationReason: revoked ? "REMOTE" : null,
    revokedAt: revoked ? "2026-07-17T02:00:00.000Z" : null,
    status: revoked ? "REVOKED" : "ACTIVE",
  };
}

test("a guardian renames a device and safely exits every other active session", async ({
  page,
}) => {
  await useGuardianRole(page);
  let otherDeviceLabel = "Safari · iPhone";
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
    const method = route.request().method();
    if (method === "PATCH") {
      expect(route.request().postDataJSON()).toEqual({
        deviceLabel: "家庭平板",
        sessionId: otherSessionId,
      });
      otherDeviceLabel = "家庭平板";
      await route.fulfill({
        contentType: "application/json",
        json: { deviceLabel: otherDeviceLabel, renamed: true, sessionId: otherSessionId },
      });
      return;
    }
    if (method === "DELETE") {
      expect(route.request().postDataJSON()).toEqual({ scope: "other-active" });
      revoked = true;
      await route.fulfill({ contentType: "application/json", json: { revokedCount: 1 } });
      return;
    }
    await route.fulfill({
      contentType: "application/json",
      json: {
        currentSessionId,
        sessions: [
          deviceSession(currentSessionId, true, "Chrome · Windows", false),
          deviceSession(otherSessionId, false, otherDeviceLabel, revoked),
        ],
      },
    });
  });

  await page.goto("/parent/account");

  await page.getByRole("button", { name: "重命名设备 2：Safari · iPhone" }).click();
  await page.getByRole("textbox", { name: "设备名称" }).fill("家庭平板");
  await page.getByRole("button", { name: "保存名称" }).click();
  await expect(page.getByText("家庭平板", { exact: true })).toBeVisible();
  await expect(page.getByRole("status").filter({ hasText: "设备已重命名" })).toBeVisible();

  await page.getByRole("button", { name: "退出所有其他设备" }).click();
  await page.getByRole("button", { name: "退出其他设备" }).click();
  await expect(page.getByText("已远程退出", { exact: true })).toBeVisible();
  await expect(
    page.getByRole("status").filter({ hasText: "已安全退出 1 个其他设备" }),
  ).toBeVisible();
  await expect(page.getByText("Chrome · Windows", { exact: true })).toBeVisible();
  await expect(page.getByText("当前设备", { exact: true })).toBeVisible();
});
