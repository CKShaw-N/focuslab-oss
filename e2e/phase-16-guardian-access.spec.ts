// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, test, type Page } from "@playwright/test";

async function useRole(page: Page, role: "child" | "parent" | "admin"): Promise<void> {
  const response = await page.request.put("/api/mock-session", { data: { role } });
  expect(response.ok()).toBe(true);
}

test("child mode hides management navigation behind one discreet protected entry", async ({
  page,
}) => {
  await useRole(page, "child");
  await page.goto("/child");

  await expect(page.getByRole("link", { name: "监护人中心" })).toHaveCount(0);
  await expect(page.getByRole("link", { name: /管理后台/ })).toHaveCount(0);
  await page.getByRole("button", { name: "打开监护人入口" }).click();
  await expect(page.getByRole("dialog", { name: "进入监护人中心" })).toBeVisible();
  await expect(page.getByLabel("监护人密码")).toHaveAttribute("type", "password");
  await page.getByRole("button", { name: "忘记密码？" }).click();
  await expect(page.getByRole("dialog", { name: "重置监护人密码" })).toBeVisible();
  await expect(page.getByText("npm.cmd run guardian:credentials -- 新密码")).toBeVisible();
  await page.getByRole("button", { name: "返回密码输入" }).click();
  await expect(page.getByLabel("监护人密码")).toBeVisible();
});

test("guardian navigation combines child support and platform management", async ({ page }) => {
  await useRole(page, "parent");
  await page.goto("/parent");

  await expect(page.getByRole("navigation", { name: "监护人中心导航" })).toBeVisible();
  for (const name of ["监护概览", "训练任务", "训练权限", "成长报告", "账户与设置"]) {
    await expect(page.getByRole("link", { name })).toBeVisible();
  }
  await expect(page.getByRole("link", { name: "管理后台" })).toHaveCount(0);
  await expect(page.getByRole("button", { name: "退出监护人中心并返回儿童端" })).toBeVisible();
});

test("module headers use readable dark surfaces without background artwork", async ({ page }) => {
  await useRole(page, "admin");
  await page.goto("/admin/modules");

  const card = page.locator(".module-management-card").first();
  const header = card.locator(".module-management-card__header");
  await expect(header.locator(".module-management-card__artwork")).toHaveCount(0);
  await expect(card.getByRole("heading", { level: 2 })).toBeVisible();

  const colors = await header.evaluate((element) => {
    const headerStyle = getComputedStyle(element);
    const heading = element.querySelector("h2");
    return {
      background: headerStyle.backgroundColor,
      text: heading ? getComputedStyle(heading).color : "",
    };
  });
  expect(colors.background).toBe("rgb(26, 29, 23)");
  expect(colors.text).toBe("rgb(247, 248, 243)");
});
