// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, test, type Page } from "@playwright/test";

async function useChildRole(page: Page): Promise<void> {
  const response = await page.request.put("/api/mock-session", { data: { role: "child" } });
  expect(response.ok()).toBe(true);
}

test("guardian entry supports production email login and private recovery", async ({ page }) => {
  await useChildRole(page);
  await page.route("**/api/guardian-recovery", async (route) => {
    const body: unknown = route.request().postDataJSON();
    expect(body).toEqual({ email: "parent@example.com" });
    await route.fulfill({ contentType: "application/json", json: { accepted: true }, status: 200 });
  });
  await page.goto("/child");

  await page.getByRole("button", { name: "打开监护人入口" }).click();
  await expect(page.getByLabel("监护人邮箱（正式账户）")).toBeVisible();
  await page.getByRole("button", { name: "忘记密码？" }).click();
  await page.getByLabel("监护人邮箱").fill("Parent@Example.com");
  await page.getByRole("button", { name: "发送重置邮件" }).click();
  await expect(page.getByText("如果该邮箱已关联监护人账户，重置邮件将很快送达。")).toBeVisible();
});

test("password reset page rejects missing recovery tokens without exposing controls", async ({
  page,
}) => {
  await page.goto("/auth/reset");

  const resetCard = page.locator(".auth-reset-card");
  await expect(page.getByRole("heading", { name: "设置新的监护人密码" })).toBeVisible();
  await expect(resetCard.getByRole("alert")).toContainText("恢复链接无效或已经过期");
  await expect(page.getByLabel("新密码")).toHaveCount(0);
  await expect(page.getByRole("link", { name: "返回儿童端" })).toBeVisible();
});
