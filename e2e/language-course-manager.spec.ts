// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
test("course manager previews, merges, backs up and deletes without clearing history", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.request.put("/api/mock-session", { data: { role: "parent" } });
  await page.goto("/parent/ai-learning");
  const manager = page.getByRole("region", { name: "语言课程管理与备份" });
  const lesson = {
    id: "ai-4f91a3bb-e4c4-44e9-8f96-88ca42b357de",
    title: "备份测试课程",
    items: [
      {
        expression: "Hello",
        meaning: "你好",
        example: "Hello!",
        prompt: "问好",
        answers: ["hello"],
      },
    ],
  };
  const backup = {
    format: "focuslab-language-courses",
    version: 1,
    exportedAt: "2026-09-29T00:00:00.000Z",
    lessons: [lesson],
  };
  const upload = async (value: unknown) =>
    manager.getByLabel("导入语言课程备份").setInputFiles({
      name: "courses.json",
      mimeType: "application/json",
      buffer: Buffer.from(JSON.stringify(value)),
    });
  await upload(backup);
  await expect(manager.getByText("将新增 1 个，跳过 0 个。")).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem("focuslab.language-courses.v1")),
  ).toBeNull();
  await manager.getByRole("button", { name: "确认合并课程" }).click();
  await expect(manager.getByRole("heading", { name: "备份测试课程" })).toBeVisible();
  await upload({ ...backup, lessons: [{ ...lesson, title: "不应覆盖" }] });
  await manager.getByRole("button", { name: "确认合并课程" }).click();
  await expect(manager.getByRole("heading", { name: "备份测试课程" })).toBeVisible();
  const download = page.waitForEvent("download");
  await manager.getByRole("button", { name: "导出语言课程备份" }).click();
  const downloaded = await download;
  expect(downloaded.suggestedFilename()).toBe("focuslab-language-courses.json");
  const downloadedPath = await downloaded.path();
  expect(downloadedPath).not.toBeNull();
  const downloadedBackup = JSON.parse(await readFile(downloadedPath!, "utf8"));
  expect(downloadedBackup.lessons).toEqual([lesson]);
  await page.evaluate(() =>
    localStorage.setItem("focuslab.language-learning.v1", "preserve-test-record"),
  );
  page.once("dialog", (dialog) => dialog.dismiss());
  await manager.getByRole("button", { name: "删除课程", exact: true }).click();
  await expect(manager.getByRole("heading", { name: "备份测试课程" })).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await manager.getByRole("button", { name: "删除课程", exact: true }).click();
  await expect(manager.getByText("尚无自定义课程", { exact: false })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("focuslab.language-learning.v1"))).toBe(
    "preserve-test-record",
  );
  await upload({ version: 99 });
  await expect(manager.getByRole("alert")).toContainText("备份无效");
  await expect(manager.getByRole("button", { name: "确认合并课程" })).toHaveCount(0);
  await upload(downloadedBackup);
  await manager.getByRole("button", { name: "确认合并课程" }).click();
  await page.reload();
  await expect(manager.getByRole("heading", { name: "备份测试课程" })).toBeVisible();
  await manager.getByLabel("搜索语言课程").fill("找不到的名称");
  await expect(manager.getByRole("heading", { name: "备份测试课程" })).toHaveCount(0);
  await manager.getByLabel("搜索语言课程").fill("备份");
  await expect(manager.getByRole("heading", { name: "备份测试课程" })).toBeVisible();
});
