// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, test, type Page } from "@playwright/test";

async function useGuardianRole(page: Page): Promise<void> {
  const response = await page.request.put("/api/mock-session", { data: { role: "parent" } });
  expect(response.ok()).toBe(true);
}

const productionSession = {
  account: { email: "parent@example.com", role: "PARENT" },
  authenticated: true,
  mode: "production",
  refreshAvailable: true,
};

test("guardian account page shows and renews only the current device session", async ({ page }) => {
  await useGuardianRole(page);
  await page.route("**/api/guardian-session", async (route) => {
    if (route.request().method() === "DELETE") {
      await route.fulfill({ contentType: "application/json", json: { authenticated: false } });
      return;
    }
    await route.fulfill({ contentType: "application/json", json: productionSession });
  });
  await page.route("**/api/guardian-session/refresh", async (route) => {
    await route.fulfill({ contentType: "application/json", json: productionSession });
  });

  await page.goto("/parent/account");

  await expect(page.getByRole("heading", { name: "账户与会话" })).toBeVisible();
  await expect(page.getByText("parent@example.com")).toBeVisible();
  await expect(page.getByText("已启用")).toBeVisible();
  await page.getByRole("button", { name: "检查并续期" }).click();
  await expect(page.getByRole("status").filter({ hasText: "正式会话已安全续期" })).toBeVisible();
});
