// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, test } from "@playwright/test";

test("native Ollama protocol resets credentials and saves its reply as a note", async ({
  page,
}) => {
  await page.request.put("/api/mock-session", { data: { role: "parent" } });
  let calls = 0;
  await page.route("http://localhost:11434/api/chat", async (route) => {
    calls++;
    expect(route.request().headers().authorization).toBeUndefined();
    expect(route.request().postDataJSON()).toMatchObject({
      model: "local-test",
      stream: false,
      options: { num_predict: 4096 },
    });
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        done: true,
        done_reason: "stop",
        message: { role: "assistant", content: "本地模型学习建议" },
      }),
    });
  });
  await page.goto("/parent/ai-chat");
  await page.getByLabel("API Key（本地模型可留空）").fill("old-provider-key");
  await page.getByRole("checkbox").check();
  await page.getByLabel("接口协议").selectOption("ollama");
  await expect(page.getByRole("checkbox")).not.toBeChecked();
  await expect(page.getByLabel("API Key（本地模型可留空）")).toHaveValue("");
  await page.getByLabel("接口基础地址").fill("http://localhost:11434");
  await page.getByLabel("模型名称", { exact: true }).fill("local-test");
  await page.getByRole("checkbox").check();
  await page.getByLabel("发送消息", { exact: true }).fill("给我学习建议");
  await page.getByRole("button", { name: "发送", exact: true }).click();
  await expect(page.getByText("本地模型学习建议", { exact: true })).toBeVisible();
  expect(calls).toBe(1);
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "存为笔记" }).click();
  await expect(page.getByRole("status").filter({ hasText: "已存入笔记本" })).toBeVisible();
});
