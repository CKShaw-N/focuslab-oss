// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, test } from "@playwright/test";

test("AI palace requires preview and confirmation then becomes trainable", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.request.put("/api/mock-session", { data: { role: "parent" } });
  const content = {
    kind: "memory-palace",
    title: "AI 房间",
    places: [
      { name: "门口", content: "苹果", association: "苹果守门" },
      { name: "书桌", content: "月亮", association: "月亮在读书" },
    ],
  };
  await page.route("https://model.example/v1/chat/completions", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        choices: [{ finish_reason: "stop", message: { content: JSON.stringify(content) } }],
      }),
    }),
  );
  await page.goto("/parent/ai-chat");
  await page.getByLabel("接口基础地址").fill("https://model.example/v1");
  await page.getByLabel("模型名称", { exact: true }).fill("test");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "生成记忆宫殿", exact: true }).click();
  await page.getByRole("button", { name: "发送", exact: true }).click();
  await page.getByRole("button", { name: "编辑副本", exact: true }).click();
  await page.getByLabel("内容标题").fill("编辑后的房间");
  await page
    .getByRole("textbox", { name: "联想画面（可选）", exact: true })
    .first()
    .fill("巨大的苹果守门");
  await page.getByRole("button", { name: "保留编辑副本" }).click();
  await expect(page.getByText(JSON.stringify(content), { exact: true })).toBeVisible();
  const copy = page
    .locator("article")
    .filter({ has: page.getByRole("heading", { name: "本地编辑副本（未发送给 AI）" }) });
  await copy.getByRole("button", { name: "预览记忆宫殿", exact: true }).click();
  expect(await page.evaluate(() => localStorage.getItem("focuslab.memory-palace.v1"))).toBeNull();
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("button", { name: "确认创建记忆宫殿" }).click();
  expect(await page.evaluate(() => localStorage.getItem("focuslab.memory-palace.v1"))).toBeNull();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "确认创建记忆宫殿" }).click();
  await expect(page.getByRole("button", { name: "宫殿已创建", exact: true })).toBeDisabled();
  await page.request.put("/api/mock-session", { data: { role: "child" } });
  await page.goto("/child/modules/memory-palace");
  await page.getByRole("button", { name: /^编辑后的房间/ }).click();
  await expect(page.getByRole("textbox", { name: "记忆内容", exact: true })).toHaveValue("苹果");
  await page.getByRole("button", { name: "开始记忆", exact: true }).click();
  await expect(page.getByText("巨大的苹果守门", { exact: true })).toBeVisible();
});
