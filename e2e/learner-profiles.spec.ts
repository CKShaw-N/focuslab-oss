// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, test } from "@playwright/test";

test.beforeEach(async ({ page }) => {
  await page.request.put("/api/mock-session", { data: { role: "parent" } });
  await page.goto("/parent/profiles");
  await expect(page.getByText("还没有档案。", { exact: true })).toBeVisible();
});

test("profiles persist, rename and archive without moving legacy data", async ({ page }) => {
  await page.evaluate(() => localStorage.setItem("focuslab.schulte-grid.v1", "legacy-unchanged"));
  await page.getByLabel("新档案昵称").fill("小明");
  await page.getByRole("button", { name: "创建档案", exact: true }).click();
  await expect(page.getByText("小明 · 未归档", { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "改名：小明", exact: true }).click();
  await page.getByLabel("修改昵称").fill("小红");
  await page.getByRole("button", { name: "保存昵称", exact: true }).click();
  page.on("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "归档：小红", exact: true }).click();
  await expect(page.getByText("小红 · 已归档", { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "恢复：小红", exact: true }).click();
  await expect(page.getByText("小红 · 未归档", { exact: true })).toBeVisible();
  expect(await page.evaluate(() => localStorage.getItem("focuslab.schulte-grid.v1"))).toBe(
    "legacy-unchanged",
  );
});

test("stale tab is rejected and its input survives reload of the registry", async ({
  page,
  context,
}) => {
  const other = await context.newPage();
  await other.goto("/parent/profiles");
  await expect(other.getByText("还没有档案。", { exact: true })).toBeVisible();
  await page.getByLabel("新档案昵称").fill("甲");
  await page.getByRole("button", { name: "创建档案", exact: true }).click();
  await expect(page.getByText("甲 · 未归档", { exact: true })).toBeVisible();
  await other.getByLabel("新档案昵称").fill("乙");
  await other.getByRole("button", { name: "创建档案", exact: true }).click();
  await expect(
    other.getByRole("region", { name: "学习档案管理" }).getByRole("alert"),
  ).toContainText("档案已变化");
  await expect(other.getByLabel("新档案昵称")).toHaveValue("乙");
  await other.getByRole("button", { name: "重新读取档案" }).click();
  await expect(other.getByText("甲 · 未归档", { exact: true })).toBeVisible();
  await other.getByRole("button", { name: "创建档案", exact: true }).click();
  await expect(other.getByText("乙 · 未归档", { exact: true })).toBeVisible();
});

test("unknown stored version blocks creation without resetting data", async ({ page }) => {
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open("focuslab.learner-profiles", 1);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction("registry", "readwrite");
          tx.objectStore("registry").put({ version: 99, marker: "preserve" }, "current");
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onabort = () => {
            db.close();
            reject(tx.error);
          };
        };
      }),
  );
  await page.reload();
  await expect(page.getByRole("region", { name: "学习档案管理" }).getByRole("alert")).toContainText(
    "档案无法读取",
  );
  await page.getByLabel("新档案昵称").fill("不应写入");
  await expect(page.getByRole("button", { name: "创建档案", exact: true })).toBeDisabled();
  const stored = await page.evaluate(
    () =>
      new Promise((resolve, reject) => {
        const request = indexedDB.open("focuslab.learner-profiles", 1);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result;
          const tx = db.transaction("registry", "readonly");
          const get = tx.objectStore("registry").get("current");
          tx.oncomplete = () => {
            db.close();
            resolve(get.result);
          };
        };
      }),
  );
  expect(stored).toEqual({ version: 99, marker: "preserve" });
});
