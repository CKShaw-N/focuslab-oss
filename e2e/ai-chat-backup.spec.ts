// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
test("pending replies preserve editing and full backups reject additions without losing data", async ({
  page,
}) => {
  await page.request.put("/api/mock-session", { data: { role: "parent" } });
  let release!: () => void;
  const held = new Promise<void>((resolve) => {
    release = resolve;
  });
  let calls = 0;
  await page.route("https://model.example/v1/chat/completions", async (route) => {
    calls++;
    await held;
    await route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        choices: [{ finish_reason: "stop", message: { content: "新回答" } }],
      }),
    });
  });
  await page.goto("/parent/ai-chat");
  await page.getByText("对话备份与恢复", { exact: true }).click();
  const restore = async (count: number) => {
    const messages = Array.from({ length: count }, (_, i) => ({
      id: `00000000-0000-4000-8000-${String(i).padStart(12, "0")}`,
      role: "assistant",
      content: `副本${i}`,
      edited: true,
    }));
    await page.getByLabel("导入对话备份", { exact: true }).setInputFiles({
      name: "chat.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify({ format: "focuslab-ai-chat", version: 1, messages })),
    });
    page.once("dialog", (dialog) => dialog.accept());
    await page.getByRole("button", { name: "确认恢复对话" }).click();
  };
  await restore(1);
  await page.getByRole("button", { name: "编辑副本", exact: true }).click();
  await page.getByLabel("回答正文").fill("保留这段编辑");
  await page.getByLabel("接口基础地址").fill("https://model.example/v1");
  await page.getByLabel("模型名称", { exact: true }).fill("test");
  await page.getByRole("checkbox").check();
  await page.getByLabel("发送消息", { exact: true }).fill("继续");
  await page.getByRole("button", { name: "发送", exact: true }).click();
  await expect(page.getByRole("button", { name: "保留编辑副本" })).toBeDisabled();
  await expect(page.getByLabel("回答正文")).toHaveValue("保留这段编辑");
  release();
  await expect(page.getByText("新回答", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "保留编辑副本" }).click();
  await expect(page.getByText("保留这段编辑", { exact: true })).toBeVisible();
  await restore(100);
  await page.getByRole("button", { name: "编辑副本", exact: true }).first().click();
  await page.getByLabel("回答正文").fill("容量满时也要保留编辑");
  await page.getByRole("button", { name: "保留编辑副本" }).click();
  await expect(page.getByLabel("回答正文")).toHaveValue("容量满时也要保留编辑");
  await expect(page.getByText(/无法保留副本：对话达到备份容量上限/)).toBeVisible();
  await page.getByRole("checkbox").check();
  await page.getByLabel("发送消息", { exact: true }).fill("超出容量的请求");
  await page.getByRole("button", { name: "发送", exact: true }).click();
  await expect(page.getByText(/对话已接近备份容量上限/)).toBeVisible();
  expect(calls).toBe(1);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "导出当前对话" }).click();
  const raw = await readFile((await (await download).path())!, "utf8");
  expect(JSON.parse(raw).messages).toHaveLength(100);
});
test("chat backup restores messages without credentials and excludes edited copies from requests", async ({
  page,
}) => {
  await page.request.put("/api/mock-session", { data: { role: "parent" } });
  const requests: { messages: { content: string }[] }[] = [];
  await page.route("https://model.example/v1/chat/completions", (route) => {
    requests.push(route.request().postDataJSON());
    return route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        choices: [{ finish_reason: "stop", message: { content: "学习你好" } }],
      }),
    });
  });
  await page.goto("/parent/ai-chat");
  await page.getByLabel("接口基础地址").fill("https://model.example/v1");
  await page.getByLabel("模型名称", { exact: true }).fill("test");
  await page.getByLabel("API Key（本地模型可留空）").fill("private-key-for-test");
  await page.getByRole("checkbox").check();
  await page.getByLabel("发送消息").fill("帮我学习");
  await page.getByRole("button", { name: "发送", exact: true }).click();
  await page.getByRole("button", { name: "编辑副本", exact: true }).click();
  await page.getByLabel("回答正文").fill("仅本地编辑的内容");
  await page.getByRole("button", { name: "保留编辑副本" }).click();
  await page.getByText("对话备份与恢复", { exact: true }).click();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "导出当前对话" }).click();
  const raw = await readFile((await (await download).path())!, "utf8");
  expect(raw).not.toContain("private-key-for-test");
  expect(raw).not.toContain("model.example");
  await page.reload();
  await page.getByLabel("API Key（本地模型可留空）").fill("new-key");
  await page.getByText("对话备份与恢复", { exact: true }).click();
  await page
    .getByLabel("导入对话备份", { exact: true })
    .setInputFiles({ name: "chat.json", mimeType: "application/json", buffer: Buffer.from(raw) });
  expect(requests).toHaveLength(1);
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("button", { name: "确认恢复对话" }).click();
  await expect(page.getByLabel("API Key（本地模型可留空）")).toHaveValue("new-key");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "确认恢复对话" }).click();
  await expect(page.getByText("仅本地编辑的内容", { exact: true })).toBeVisible();
  await expect(page.getByLabel("API Key（本地模型可留空）")).toHaveValue("");
  await expect(page.getByRole("checkbox")).not.toBeChecked();
  expect(requests).toHaveLength(1);
  await page.getByLabel("接口基础地址").fill("https://model.example/v1");
  await page.getByLabel("模型名称", { exact: true }).fill("test");
  await page.getByRole("checkbox").check();
  await page.getByLabel("发送消息").fill("继续学习");
  await page.getByRole("button", { name: "发送", exact: true }).click();
  await expect(page.getByText("学习你好", { exact: true })).toHaveCount(2);
  expect(requests[1]!.messages.map((message) => message.content)).toEqual([
    "帮我学习",
    "学习你好",
    "继续学习",
  ]);
});
