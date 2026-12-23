// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, test } from "@playwright/test";

test("custom durations sync across tabs and completion is counted once", async ({
  page,
  context,
}) => {
  await page.goto("/child");
  await page.getByRole("button", { name: "番茄钟", exact: true }).click();
  await page.getByRole("button", { name: "时长设置" }).click();
  await page.getByLabel("专注时长", { exact: true }).fill("10");
  await page.getByLabel("短休息时长", { exact: true }).fill("2");
  await page.getByLabel("长休息时长", { exact: true }).fill("8");
  await page.getByRole("button", { name: "保存番茄钟设置" }).click();
  await expect(page.getByLabel("番茄钟剩余时间")).toHaveText("10:00");
  const other = await context.newPage();
  await other.goto("/child");
  await other.getByRole("button", { name: "番茄钟", exact: true }).click();
  await other.getByRole("button", { name: "时长设置" }).click();
  await expect(other.getByLabel("专注时长", { exact: true })).toHaveValue("10");
  await page.getByRole("button", { name: "开始番茄钟" }).click();
  await other.bringToFront();
  await expect(other.getByRole("button", { name: "保存番茄钟设置" })).toBeDisabled();
  await other.getByRole("button", { name: "返回计时" }).click();
  await expect(other.getByRole("button", { name: "暂停番茄钟" })).toBeVisible();
  await other.getByRole("button", { name: "暂停番茄钟" }).click();
  await page.bringToFront();
  await expect(page.getByRole("button", { name: "继续番茄钟" })).toBeVisible();
  await page.getByRole("button", { name: "继续番茄钟" }).click();
  // Simulate elapsed wall-clock time in the isolated test database, not a real user profile.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open("focuslab.pomodoro", 1);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const database = request.result;
          const transaction = database.transaction("state", "readwrite");
          const store = transaction.objectStore("state");
          const get = store.get("local-default");
          get.onsuccess = () =>
            store.put({ ...get.result, deadline: Date.now() - 1 }, "local-default");
          transaction.oncomplete = () => {
            database.close();
            resolve();
          };
          transaction.onabort = () => {
            database.close();
            reject(transaction.error);
          };
        };
      }),
  );
  await expect(page.getByText(/已完成 1 轮专注/)).toBeVisible();
  await other.bringToFront();
  await expect(other.getByText(/已完成 1 轮专注/)).toBeVisible();
  await other.reload();
  await other.getByRole("button", { name: "番茄钟", exact: true }).click();
  await expect(other.getByText(/已完成 1 轮专注/)).toBeVisible();
  await other.getByRole("button", { name: "准备下一阶段" }).click();
  await expect(other.getByLabel("番茄钟剩余时间")).toHaveText("02:00");
});

test("pomodoro pauses, hides and restores across reload", async ({ page }) => {
  await page.goto("/child");
  await page.getByRole("button", { name: "番茄钟", exact: true }).click();
  await expect(page.getByLabel("番茄钟剩余时间")).toHaveText("25:00");
  await page.getByRole("button", { name: "开始番茄钟" }).click();
  await expect(page.getByRole("button", { name: "暂停番茄钟" })).toBeVisible();
  await page.getByRole("button", { name: "暂停番茄钟" }).click();
  const remaining = await page.getByLabel("番茄钟剩余时间").textContent();
  await page.getByRole("button", { name: "收起" }).click();
  await page.reload();
  await page.getByRole("button", { name: "番茄钟", exact: true }).click();
  await expect(page.getByRole("button", { name: "继续番茄钟" })).toBeVisible();
  await expect(page.getByLabel("番茄钟剩余时间")).toHaveText(remaining!);
});
