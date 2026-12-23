// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, test } from "@playwright/test";

test("saved connections survive reload without keys and require explicit application", async ({
  page,
}) => {
  await page.request.put("/api/mock-session", { data: { role: "parent" } });
  let calls = 0;
  await page.route("https://model.example/**", async (route) => {
    calls++;
    await route.abort();
  });
  await page.goto("/parent/ai-chat");
  await page.getByLabel("接口协议").selectOption("anthropic");
  await page.getByLabel("接口基础地址").fill("https://model.example/v1");
  await page.getByLabel("模型名称", { exact: true }).fill("my-model");
  await page.getByLabel("API Key（本地模型可留空）").fill("secret-not-saved");
  await page.getByText("常用连接", { exact: true }).click();
  await page.getByLabel("连接名称", { exact: true }).fill("我的 Claude");
  await page.getByRole("button", { name: "保存当前连接" }).click();
  await expect(page.getByText("已保存常用连接，未保存密钥。", { exact: true })).toBeVisible();
  expect(
    await page.evaluate(() => JSON.stringify(localStorage) + JSON.stringify(sessionStorage)),
  ).not.toContain("secret-not-saved");
  await page.reload();
  await expect(page.getByLabel("接口基础地址")).toHaveValue("");
  await page.getByText("常用连接", { exact: true }).click();
  await page.getByLabel("已保存连接").selectOption({ label: "我的 Claude" });
  await page.getByLabel("API Key（本地模型可留空）").fill("different-key");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "应用所选连接" }).click();
  await expect(page.getByLabel("接口协议")).toHaveValue("anthropic");
  await expect(page.getByLabel("接口基础地址")).toHaveValue("https://model.example/v1");
  await expect(page.getByLabel("模型名称", { exact: true })).toHaveValue("my-model");
  await expect(page.getByLabel("API Key（本地模型可留空）")).toHaveValue("");
  await expect(page.getByRole("checkbox")).not.toBeChecked();
  expect(calls).toBe(0);
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("button", { name: "删除所选连接" }).click();
  await expect(page.getByRole("button", { name: "应用所选连接" })).toBeEnabled();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "删除所选连接" }).click();
  await expect(page.getByRole("button", { name: "应用所选连接" })).toBeDisabled();
  await expect(page.getByLabel("接口基础地址")).toHaveValue("https://model.example/v1");
});

test("damaged saved connections do not block manual chat configuration or reset data", async ({
  page,
}) => {
  await page.request.put("/api/mock-session", { data: { role: "parent" } });
  await page.addInitScript(() => localStorage.setItem("focuslab.ai-connections.v1", "broken"));
  await page.goto("/parent/ai-chat");
  await page.getByText("常用连接", { exact: true }).click();
  await expect(page.getByRole("alert").filter({ hasText: "常用连接无法读取" })).toBeVisible();
  await expect(page.getByRole("button", { name: "保存当前连接" })).toBeDisabled();
  await page.getByLabel("接口基础地址").fill("https://model.example/v1");
  await expect(page.getByLabel("接口基础地址")).toHaveValue("https://model.example/v1");
  expect(await page.evaluate(() => localStorage.getItem("focuslab.ai-connections.v1"))).toBe(
    "broken",
  );
});
