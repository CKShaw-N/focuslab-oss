// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, test } from "@playwright/test";
import { readFile } from "node:fs/promises";
test("guardian report shows local saved history and switches date ranges", async ({ page }) => {
  await page.setViewportSize({ width: 768, height: 1024 });
  await page.request.put("/api/mock-session", { data: { role: "parent" } });
  await page.addInitScript(() => {
    const record = {
      id: "ca16b36a-5320-443d-a0a0-c655020a5639",
      lessonId: "greetings",
      lessonTitle: "旧课程",
      completedAt: new Date(Date.now() - 40 * 86400000).toISOString(),
      seconds: 60,
      attempts: [{ itemIndex: 0, answer: "hello", correct: true }],
    };
    localStorage.setItem(
      "focuslab.language-learning.v1",
      JSON.stringify({ schemaVersion: 1, records: [record] }),
    );
    localStorage.setItem(
      "focuslab.memory-palace.v1",
      JSON.stringify({
        schemaVersion: 1,
        palaces: [],
        records: [
          {
            id: "ca16b36a-5320-443d-a0a0-c655020a5639",
            palaceId: "4f91a3bb-e4c4-44e9-8f96-88ca42b357de",
            title: "我的房间",
            completedAt: new Date().toISOString(),
            seconds: 90,
            recalled: [true, false],
          },
        ],
      }),
    );
  });
  await page.goto("/parent/reports");
  const report = page.getByRole("region", { name: "本地学习报告" });
  await expect(report.getByText(/我的房间 · 自评记住 1\/2/)).toBeVisible();
  await expect(report.getByText("50%", { exact: true })).toBeVisible();
  await expect(report.getByText(/旧课程 · 答对/)).toHaveCount(0);
  const download = page.waitForEvent("download");
  await report.getByRole("button", { name: "导出学习报告" }).click();
  const file = await download;
  expect(file.suggestedFilename()).toBe("focuslab-learning-report-7-days.csv");
  const csv = await readFile((await file.path())!, "utf8");
  expect(csv).toContain("我的房间");
  expect(csv).toContain("学习者自评");
  expect(csv).not.toContain("旧课程");
  expect(csv).not.toContain("hello");
  await report.getByRole("combobox", { name: "学习记录范围" }).selectOption("0");
  await expect(report.getByText(/旧课程 · 答对 1\/1/)).toBeVisible();
  await expect(report.getByText("100%", { exact: true })).toBeVisible();
  await report.getByText("语言学习成绩备份与恢复", { exact: true }).click();
  const historyDownload = page.waitForEvent("download");
  await report.getByRole("button", { name: "导出语言成绩备份" }).click();
  const historyFile = await historyDownload;
  const history = await readFile((await historyFile.path())!, "utf8");
  expect(JSON.parse(history).records[0].attempts[0].answer).toBe("hello");
  await page.evaluate(() => localStorage.removeItem("focuslab.language-learning.v1"));
  await report.getByRole("button", { name: "刷新学习报告" }).click();
  await expect(report.getByText(/旧课程 · 答对/)).toHaveCount(0);
  await report.getByLabel("导入语言成绩备份", { exact: true }).setInputFiles({
    name: "history.json",
    mimeType: "application/json",
    buffer: Buffer.from(history),
  });
  await expect(report.getByText(/将新增 1 条成绩/)).toBeVisible();
  await expect(report.getByText(/旧课程 · 答对/)).toHaveCount(0);
  await report.getByRole("button", { name: "确认合并语言成绩" }).click();
  await expect(report.getByText(/旧课程 · 答对 1\/1/)).toBeVisible();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: "test-results/local-learning-reports-ipad.png", fullPage: true });
});
