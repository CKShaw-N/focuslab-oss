// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, test } from "@playwright/test";

test("linked topic survives reload and completed focus opens its note", async ({ page }) => {
  await page.goto("/child/notebook");
  await page.getByRole("button", { name: "新建笔记" }).click();
  await page.getByLabel("笔记标题", { exact: true }).fill("背诵计划");
  await page.getByLabel("笔记正文", { exact: true }).fill("原始内容");
  await expect(page.getByRole("status").filter({ hasText: "已保存" })).toBeVisible();
  await page.getByRole("button", { name: "设为专注主题" }).click();
  await expect(
    page.getByText("已关联专注主题。打开番茄钟即可开始；结束后可返回这条笔记写小结。", {
      exact: true,
    }),
  ).toBeVisible();
  await page.getByRole("button", { name: "番茄钟", exact: true }).click();
  const widget = page.getByRole("complementary", { name: "番茄时钟" });
  await expect(widget.getByText("专注主题：背诵计划", { exact: true })).toBeVisible();
  await widget.getByRole("button", { name: "开始番茄钟" }).click();
  await expect(widget.getByRole("button", { name: "修改主题" })).toHaveCount(0);
  await page.reload();
  await page.getByRole("button", { name: /^番茄钟/ }).click();
  await expect(widget.getByText("专注主题：背诵计划", { exact: true })).toBeVisible();
  // Only fast-forward the isolated browser's stored deadline, never production data.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open("focuslab.pomodoro", 1);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result,
            tx = db.transaction("state", "readwrite"),
            store = tx.objectStore("state");
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onabort = () => {
            db.close();
            reject(tx.error);
          };
          const current = store.get("local-default");
          current.onsuccess = () =>
            store.put({ ...current.result, deadline: Date.now() - 1 }, "local-default");
        };
      }),
  );
  await widget.getByRole("link", { name: "写本轮专注小结（可选）" }).click();
  await expect(page.getByLabel("笔记标题", { exact: true })).toHaveValue("背诵计划");
  await expect(page.getByLabel("笔记正文", { exact: true })).toHaveValue("原始内容");
  await page.getByLabel("笔记正文", { exact: true }).fill("原始内容\n小结：完成背诵");
  await expect(page.getByRole("status").filter({ hasText: "已保存" })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("笔记正文", { exact: true })).toHaveValue(
    "原始内容\n小结：完成背诵",
  );
});
