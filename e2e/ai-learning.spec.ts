// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, test } from "@playwright/test";

test("guardian imports, edits and persists reviewed learning content on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  expect((await page.request.put("/api/mock-session", { data: { role: "parent" } })).ok()).toBe(
    true,
  );
  await page.goto("/parent/ai-learning");
  await expect(page.getByRole("heading", { name: "AI 学习工作台", exact: true })).toBeVisible();
  await expect(page.getByRole("link", { name: "打开 AI 聊天助手" })).toHaveAttribute(
    "href",
    "/parent/ai-chat",
  );
  await expect(page.getByRole("button", { name: "生成学习草稿" })).not.toBeVisible();
  await page.getByText("高级导入与草稿库", { exact: true }).click();
  await expect(page.getByRole("button", { name: "生成学习草稿" })).toBeDisabled();
  await page.getByText("导入已有学习内容", { exact: true }).click();
  await page.getByLabel("导入学习内容 JSON").setInputFiles({
    name: "content.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        kind: "flashcards",
        title: "学习问候",
        items: [{ frontText: "你好", backText: "hello", mnemonicHint: "" }],
      }),
    ),
  });
  await page.getByLabel("第 1 项卡片背面").fill("Hello!");
  await expect(page.getByRole("button", { name: "确认保存到学习库" })).toBeDisabled();
  await page.getByLabel("我已核对内容，确认适合学习使用").check();
  await page.getByRole("button", { name: "确认保存到学习库" }).click();
  await expect(page.getByRole("button", { name: "已保存", exact: true })).toBeVisible();
  await page.reload();
  await page.getByText("高级导入与草稿库", { exact: true }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "加入复习卡组" }).click();
  await expect(page.getByText(/整批卡片已加入/)).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "加入复习卡组" }).click();
  await expect(page.getByText(/这批卡片已加入过/)).toBeVisible();
  const cardCount = await page.evaluate(
    () => JSON.parse(localStorage.getItem("focuslab.flashcards.v1")!).cards.length,
  );
  expect(cardCount).toBe(1);
  await expect(page.getByRole("button", { name: "导出 学习问候", exact: true })).toHaveCount(1);
  await page.getByRole("button", { name: "复制并编辑" }).click();
  await expect(page.getByLabel("第 1 项卡片背面")).toHaveValue("Hello!");
  const bounds = await page.evaluate(() => ({
    width: document.documentElement.clientWidth,
    scroll: document.documentElement.scrollWidth,
  }));
  expect(bounds.scroll).toBeLessThanOrEqual(bounds.width);
});
