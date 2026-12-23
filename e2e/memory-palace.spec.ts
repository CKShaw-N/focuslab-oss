// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, test } from "@playwright/test";
import { openFold } from "./support/focus";
import { readFile } from "node:fs/promises";

test("palace editor and recall preserve saved routes, self-ratings and backup", async ({
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.request.put("/api/mock-session", { data: { role: "child" } });
  await page.goto("/child/modules/memory-palace");
  await page.getByRole("button", { name: "新建宫殿" }).click();
  await page.getByLabel("宫殿名称", { exact: true }).fill("测试房间");
  for (const [index, word] of ["苹果", "书本", "月亮"].entries()) {
    await page.getByRole("list", { name: "地点路线" }).getByRole("button").nth(index).click();
    await page.getByLabel("记忆内容", { exact: true }).fill(word);
  }
  await page.getByRole("button", { name: "保存宫殿", exact: true }).click();
  await expect(page.getByRole("status")).toHaveText("宫殿已保存");
  // The editor is its own screen; the list (with search) is one step back.
  await page.getByRole("button", { name: "返回宫殿列表" }).click();
  await page.getByRole("searchbox", { name: "搜索宫殿或地点" }).fill("窗边");
  await expect(page.getByText("找到 1 个宫殿；搜索不会改变当前编辑。")).toBeVisible();
  await page.getByRole("searchbox", { name: "搜索宫殿或地点" }).fill("不存在");
  await expect(page.getByText("找到 0 个宫殿；搜索不会改变当前编辑。")).toBeVisible();
  await page.getByRole("searchbox", { name: "搜索宫殿或地点" }).fill("");
  await page.getByRole("button", { name: /^测试房间/ }).click();
  await page.getByRole("textbox", { name: "宫殿名称", exact: true }).fill("未保存标题");
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("button", { name: "放弃未保存编辑" }).click();
  await expect(page.getByRole("textbox", { name: "宫殿名称", exact: true })).toHaveValue(
    "未保存标题",
  );
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "放弃未保存编辑" }).click();
  await expect(page.getByRole("textbox", { name: "宫殿名称", exact: true })).toHaveValue(
    "测试房间",
  );
  await page.getByRole("button", { name: "开始记忆", exact: true }).click();
  await page.getByRole("button", { name: "下一地点" }).click();
  await page.getByRole("button", { name: "下一地点" }).click();
  await page.getByRole("button", { name: "开始回忆", exact: true }).click();
  await expect(page.getByText("苹果", { exact: true })).toHaveCount(0);
  for (let i = 0; i < 3; i++) {
    await page.getByRole("button", { name: "揭晓内容" }).click();
    await page
      .getByRole("button", { name: i === 1 ? "还需巩固" : "我记住了", exact: true })
      .click();
  }
  await expect(page.getByText("自评记住 2/3 个地点")).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("本轮自评记录已自动保存");
  await page.getByRole("button", { name: "返回路线" }).click();
  await page.reload();
  await page.getByRole("button", { name: /^测试房间/ }).click();
  await expect(page.getByRole("textbox", { name: "记忆内容", exact: true })).toHaveValue("苹果");
  await page.getByRole("button", { name: "返回宫殿列表" }).click();
  await openFold(page, "最近自评记录");
  await expect(page.getByText(/测试房间 · 记住 2\/3/)).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "导出宫殿备份" }).click();
  const downloaded = await download;
  expect(downloaded.suggestedFilename()).toBe("focuslab-memory-palace.json");
  const backup = await readFile((await downloaded.path())!, "utf8");
  await page.getByRole("button", { name: /^测试房间/ }).click();
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("button", { name: "删除当前宫殿" }).click();
  await expect(page.getByRole("textbox", { name: "宫殿名称", exact: true })).toHaveValue(
    "测试房间",
  );
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "删除当前宫殿" }).click();
  await expect(page.getByRole("status")).toContainText("历史自评记录已保留");
  await openFold(page, "最近自评记录");
  await expect(page.getByText(/测试房间 · 记住 2\/3/)).toBeVisible();
  expect(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem("focuslab.memory-palace.v1")!).palaces.length,
    ),
  ).toBe(0);
  await page.getByLabel("导入宫殿备份", { exact: true }).setInputFiles({
    name: "palace.json",
    mimeType: "application/json",
    buffer: Buffer.from(backup),
  });
  await page.getByRole("button", { name: "确认合并备份" }).click();
  await expect(page.getByRole("status")).toHaveText("备份已合并，原有同编号数据未覆盖。");
  const stored = await page.evaluate(() =>
    JSON.parse(localStorage.getItem("focuslab.memory-palace.v1")!),
  );
  expect(stored.palaces).toHaveLength(1);
  expect(stored.records).toHaveLength(1);
  await page.getByRole("button", { name: /^测试房间/ }).click();
  await expect(page.getByRole("textbox", { name: "记忆内容", exact: true })).toHaveValue("苹果");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: "test-results/memory-palace-ipad.png", fullPage: true });
});

test("corrupt palace data is never reset", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.request.put("/api/mock-session", { data: { role: "child" } });
  await page.addInitScript(() => localStorage.setItem("focuslab.memory-palace.v1", "{broken"));
  await page.goto("/child/modules/memory-palace");
  await expect(page.getByRole("alert").filter({ hasText: "已保留原数据" })).toBeVisible();
  await expect(page.getByRole("button", { name: "新建宫殿" })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("focuslab.memory-palace.v1"))).toBe(
    "{broken",
  );
});

test("new drafts can be discarded but read failure preserves current editing", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.request.put("/api/mock-session", { data: { role: "child" } });
  await page.goto("/child/modules/memory-palace");
  await page.getByRole("button", { name: "新建宫殿" }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "放弃未保存编辑" }).click();
  await expect(page.getByRole("textbox", { name: "宫殿名称", exact: true })).toHaveCount(0);
  expect(await page.evaluate(() => localStorage.getItem("focuslab.memory-palace.v1"))).toBeNull();
  await page.getByRole("button", { name: "新建宫殿" }).click();
  await page.getByRole("textbox", { name: "宫殿名称", exact: true }).fill("保留这个草稿");
  await page.evaluate(() => localStorage.setItem("focuslab.memory-palace.v1", "broken"));
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "放弃未保存编辑" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "当前编辑仍保留" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "宫殿名称", exact: true })).toHaveValue(
    "保留这个草稿",
  );
  expect(await page.evaluate(() => localStorage.getItem("focuslab.memory-palace.v1"))).toBe(
    "broken",
  );
});

test("palace templates create new routes and canceled navigation preserves editing", async ({
  page,
}) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.request.put("/api/mock-session", { data: { role: "child" } });
  await page.goto("/child/modules/memory-palace");
  await page.getByRole("radio", { name: /校园路线/ }).check();
  await page.getByRole("button", { name: "新建宫殿" }).click();
  await expect(page.getByRole("textbox", { name: "宫殿名称", exact: true })).toHaveValue(
    "校园路线",
  );
  await expect(page.getByRole("list", { name: "地点路线" }).getByRole("button")).toHaveCount(5);
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("button", { name: "返回宫殿列表" }).click();
  await expect(page.getByRole("textbox", { name: "地点名称", exact: true })).toHaveValue("校门");
  const route = page.getByRole("list", { name: "地点路线" });
  for (let index = 0; index < 5; index++) {
    await route.getByRole("button").nth(index).click();
    await page.getByRole("textbox", { name: "记忆内容", exact: true }).fill(`内容 ${index + 1}`);
  }
  await page.getByRole("button", { name: "保存宫殿", exact: true }).click();
  await page.getByRole("button", { name: "开始记忆", exact: true }).click();
  await expect(page.getByText("内容 1", { exact: true })).toBeVisible();
});
