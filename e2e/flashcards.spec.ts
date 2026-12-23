// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, test, type Page } from "@playwright/test";
import { showFocusControls } from "./support/focus";

async function useChildRole(page: Page): Promise<void> {
  const response = await page.request.put("/api/mock-session", { data: { role: "child" } });
  expect(response.ok()).toBe(true);
}

async function createDeckAndCard(page: Page): Promise<void> {
  await page.goto("/child/modules/flashcards");
  await page.getByRole("tab", { name: "卡片管理" }).click();
  await page.getByLabel("卡片组名称").fill("英语词汇");
  await page.getByLabel("简短说明").fill("基础词汇");
  await page.getByRole("button", { name: "创建卡片组" }).click();
  await page.getByRole("button", { name: "新建卡片" }).click();
  await page.getByLabel("正面文字").fill("apple");
  await page.getByLabel("背面文字").fill("苹果");
  await page.getByLabel("发音文本").fill("apple");
  await page.getByLabel("例句").fill("I eat an apple.");
  await page.getByLabel("联想提示").fill("红苹果");
  await page.getByLabel("标签").fill("英语, 水果");
  await page.getByRole("button", { name: "创建卡片", exact: true }).click();
}

test.beforeEach(async ({ page }) => {
  await useChildRole(page);
});

for (const viewport of [
  { width: 375, height: 667 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1366, height: 768 },
]) {
  test(`a child can create and review a flashcard at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await createDeckAndCard(page);
    await page.getByRole("tab", { name: "今日复习" }).click();
    await page.getByRole("button", { name: "开始或继续卡片复习" }).click();
    await expect(page.getByRole("dialog", { name: "卡片专注复习" })).toBeVisible();
    await expect(page.getByRole("dialog", { name: "卡片专注复习" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "显示控制按钮" })).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "显示答案" })).toBeFocused();
    await expect(page.getByRole("button", { name: "显示答案" })).toBeInViewport();
    await expect(page.getByRole("heading", { name: "apple" })).toBeVisible();
    await page.getByRole("button", { name: "显示答案" }).click();
    await expect(page.getByText("苹果", { exact: true })).toBeVisible();
    await showFocusControls(page);
    await page.getByRole("button", { name: "暂停并返回" }).click();
    await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");
    await page.getByRole("button", { name: "开始或继续卡片复习" }).click();
    await expect(page.getByText("苹果", { exact: true })).toBeVisible();
    await page.getByRole("button", { name: "掌握 · 3 天" }).click();
    await expect(page.getByRole("heading", { name: "复习完啦！" })).toBeVisible();
    await expect(page.getByRole("dialog", { name: "卡片专注复习" })).toHaveCount(0);
    await page.getByRole("tab", { name: "学习记录" }).click();
    await expect(page.getByText(/掌握 · 3 天/)).toBeVisible();
  });
}

test("card editing and deletion require an explicit confirmation", async ({ page }) => {
  await createDeckAndCard(page);
  const card = page
    .locator('[data-card-id="entity-2"], [data-card-id]')
    .filter({ hasText: "apple" });
  await card.getByRole("button", { name: "编辑" }).click();
  await page.getByLabel("正面文字").fill("green apple");
  await page.getByRole("button", { name: "保存卡片" }).click();
  await expect(page.getByRole("heading", { name: "green apple" })).toBeVisible();

  await card.getByRole("button", { name: "删除" }).click();
  await expect(page.getByRole("dialog", { name: "删除卡片？" })).toBeVisible();
  await page.getByRole("button", { name: "取消" }).click();
  await expect(page.getByRole("heading", { name: "green apple" })).toBeVisible();
  await card.getByRole("button", { name: "删除" }).click();
  await page.getByRole("button", { name: "确认删除" }).click();
  await expect(page.getByRole("heading", { name: "这个卡片组还是空的" })).toBeVisible();
});

test("invalid flashcard JSON is rejected", async ({ page }) => {
  await page.goto("/child/modules/flashcards");
  await page.getByRole("tab", { name: "卡片管理" }).click();
  await page.getByText("备份与迁移", { exact: true }).click();
  await page.getByLabel("导入 JSON").fill("not-json");
  await page.getByRole("button", { name: "导入并合并" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "导入内容不是有效 JSON" })).toBeVisible();
});
