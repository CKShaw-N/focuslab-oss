// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, test } from "@playwright/test";
test("Gemini connection can be saved and produces reusable notes without URL credentials", async ({
  page,
}) => {
  await page.request.put("/api/mock-session", { data: { role: "parent" } });
  let calls = 0;
  await page.route(
    "https://gemini.example/v1beta/models/gemini-test:generateContent",
    async (route) => {
      calls++;
      expect(route.request().headers()["x-goog-api-key"]).toBe("fake-gemini-key");
      expect(new URL(route.request().url()).search).toBe("");
      expect(route.request().postDataJSON().contents).toEqual([
        { role: "user", parts: [{ text: "设计记忆法" }] },
      ]);
      await route.fulfill({
        contentType: "application/json",
        body: JSON.stringify({
          candidates: [
            {
              finishReason: "STOP",
              content: { role: "model", parts: [{ text: "用故事串起词语。" }] },
            },
          ],
        }),
      });
    },
  );
  await page.goto("/parent/ai-chat");
  await page.getByLabel("接口协议").selectOption("gemini");
  await page.getByLabel("接口基础地址").fill("https://gemini.example");
  await page.getByLabel("模型名称", { exact: true }).fill("models/gemini-test");
  await page.getByText("常用连接", { exact: true }).click();
  await page.getByLabel("连接名称", { exact: true }).fill("我的 Gemini");
  await page.getByRole("button", { name: "保存当前连接" }).click();
  await expect(page.getByText("已保存常用连接，未保存密钥。", { exact: true })).toBeVisible();
  await page.getByLabel("API Key（本地模型可留空）").fill("fake-gemini-key");
  await page.getByRole("checkbox").check();
  await page.getByLabel("发送消息", { exact: true }).fill("设计记忆法");
  await page.getByRole("button", { name: "发送", exact: true }).click();
  await expect(page.getByText("用故事串起词语。", { exact: true })).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "存为笔记" }).click();
  await expect(page.getByRole("status").filter({ hasText: "已存入笔记本" })).toBeVisible();
  expect(calls).toBe(1);
  expect(await page.evaluate(() => JSON.stringify(localStorage))).not.toContain("fake-gemini-key");
});
