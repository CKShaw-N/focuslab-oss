// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, test } from "@playwright/test";

test("Claude keeps failed input, uses its own headers and saves reviewed cards", async ({
  page,
}) => {
  await page.request.put("/api/mock-session", { data: { role: "parent" } });
  let calls = 0;
  const content = JSON.stringify({
    kind: "flashcards",
    title: "Claude 卡片",
    items: [{ frontText: "你好", backText: "Hello", mnemonicHint: "问候" }],
  });
  await page.route("https://claude.example/v1/messages", async (route) => {
    calls++;
    expect(route.request().headers()["x-api-key"]).toBe("private-claude-key");
    expect(route.request().headers().authorization).toBeUndefined();
    expect(route.request().headers()["anthropic-version"]).toBe("2023-06-01");
    expect(route.request().headers()["anthropic-dangerous-direct-browser-access"]).toBe("true");
    expect(route.request().postDataJSON()).toMatchObject({
      model: "test-claude",
      max_tokens: 4096,
      stream: false,
    });
    if (calls === 1) return route.fulfill({ status: 401, body: "private-claude-key" });
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        type: "message",
        role: "assistant",
        stop_reason: "end_turn",
        content: [{ type: "text", text: content }],
      }),
    });
  });
  await page.goto("/parent/ai-chat");
  await page.getByLabel("API Key（本地模型可留空）").fill("old-key");
  await page.getByRole("checkbox").check();
  await page.getByLabel("接口协议").selectOption("anthropic");
  await expect(page.getByRole("checkbox")).not.toBeChecked();
  await expect(page.getByLabel("API Key（本地模型可留空）")).toHaveValue("");
  await page.getByLabel("接口基础地址").fill("https://claude.example");
  await page.getByLabel("模型名称", { exact: true }).fill("test-claude");
  await page.getByLabel("发送消息", { exact: true }).fill("生成问候卡片");
  await page.getByRole("checkbox").check();
  await expect(page.getByRole("button", { name: "发送", exact: true })).toBeDisabled();
  await page.getByLabel("API Key（本地模型可留空）").fill("private-claude-key");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "发送", exact: true }).click();
  await expect(page.getByText(/连接或响应失败/)).toBeVisible();
  await expect(page.getByLabel("发送消息", { exact: true })).toHaveValue("生成问候卡片");
  await expect(page.getByText("private-claude-key", { exact: true })).toHaveCount(0);
  expect(calls).toBe(1);
  await page.getByRole("button", { name: "发送", exact: true }).click();
  await expect(page.getByText(content, { exact: true })).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "加入记忆卡片" }).click();
  await expect(page.getByRole("status").filter({ hasText: "已加入记忆卡片" })).toBeVisible();
  expect(calls).toBe(2);
  expect(
    await page.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage)),
  ).not.toContain("private-claude-key");
});
