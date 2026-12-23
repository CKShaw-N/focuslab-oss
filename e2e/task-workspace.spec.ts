// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { test, expect } from "@playwright/test";
test("independent tasks save, undo completion and open mobile details", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/child/tasks");
  await expect(page.getByLabel("快速添加待办")).toBeEnabled();
  await page.getByLabel("快速添加待办").fill("阅读十分钟");
  await page.getByRole("button", { name: "添加", exact: true }).click();
  await expect(page.getByRole("heading", { name: "阅读十分钟" })).toBeVisible();
  await page.getByRole("button", { name: "返回待办" }).click();
  // Completion commits to IndexedDB before the controlled checkbox changes state.
  await page.getByRole("checkbox", { name: "完成：阅读十分钟" }).click();
  await expect(page.getByRole("status")).toHaveText("任务已完成");
  await page.locator(".task-completed > summary").click();
  await expect(page.getByRole("checkbox", { name: "完成：阅读十分钟" })).toBeChecked();
  await page.getByRole("button", { name: "撤销完成" }).click();
  await expect(page.getByText("已撤销完成")).toBeVisible();
  await page.reload();
  await expect(page.getByRole("checkbox", { name: "完成：阅读十分钟" })).not.toBeChecked();
  await page.getByRole("button", { name: "阅读十分钟", exact: true }).click();
  await expect(page.getByRole("link", { name: "阅读十分钟", exact: true })).toBeVisible();
});
