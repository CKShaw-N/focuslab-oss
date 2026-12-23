// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, test } from "@playwright/test";

test("direct chat uses the chosen endpoint and saves a response as a note without storing the key", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.request.put("/api/mock-session", { data: { role: "parent" } });
  let calls = 0;
  await page.route("https://model.example/v1/chat/completions", async (route) => {
    calls += 1;
    expect(route.request().headers().authorization).toBe("Bearer fake-browser-key");
    expect(route.request().postDataJSON().messages[0].content).toBe("帮我学习");
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        choices: [{ message: { content: "学习建议：每天回忆三个词句。" }, finish_reason: "stop" }],
      }),
    });
  });
  await page.goto("/parent/ai-learning");
  await page.getByRole("link", { name: "打开 AI 聊天助手" }).click();
  await page.getByLabel("接口基础地址").fill("https://model.example/v1");
  await page.getByLabel("模型名称", { exact: true }).fill("example");
  await page.getByLabel("API Key（本地模型可留空）").fill("fake-browser-key");
  await page.getByRole("checkbox").check();
  await page.getByLabel("发送消息", { exact: true }).fill("帮我学习");
  await page.getByRole("button", { name: "发送", exact: true }).click();
  await expect(page.getByText("学习建议：每天回忆三个词句。", { exact: true })).toBeVisible();
  expect(calls).toBe(1);
  page.on("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "存为笔记" }).click();
  await expect(page.getByRole("status")).toContainText("已存入笔记本");
  expect(
    await page.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage)),
  ).not.toContain("fake-browser-key");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: "test-results/ai-chat-mobile.png", fullPage: true });
  await page.reload();
  await expect(page.getByLabel("API Key（本地模型可留空）")).toHaveValue("");
  await page.request.put("/api/mock-session", { data: { role: "child" } });
  await page.goto("/child/notebook");
  await expect(page.getByRole("button", { name: /学习建议/ }).first()).toBeVisible();
});

test("AI card responses are validated and added once", async ({ page }) => {
  await page.request.put("/api/mock-session", { data: { role: "parent" } });
  await page.route("https://model.example/v1/chat/completions", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        choices: [
          {
            finish_reason: "stop",
            message: {
              content: JSON.stringify({
                kind: "flashcards",
                title: "测试卡组",
                items: [{ frontText: "你好", backText: "Hello", mnemonicHint: "问候" }],
              }),
            },
          },
        ],
      }),
    }),
  );
  await page.goto("/parent/ai-chat");
  await page.getByLabel("接口基础地址").fill("https://model.example/v1");
  await page.getByLabel("模型名称", { exact: true }).fill("example");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "生成记忆卡片", exact: true }).click();
  await page.getByRole("button", { name: "发送", exact: true }).click();
  page.on("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "加入记忆卡片" }).click();
  await expect(page.getByRole("status")).toContainText("已加入记忆卡片");
  await expect(page.getByRole("button", { name: "加入记忆卡片" })).toBeDisabled();
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("focuslab.flashcards.v1")!).cards.length,
    ),
  ).toBe(1);
});
