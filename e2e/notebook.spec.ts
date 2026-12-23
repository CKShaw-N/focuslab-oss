// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { test, expect } from "@playwright/test";
test("notebook tasks persist completion and remain editable as plain text", async ({ page }) => {
  await page.goto("/child/notebook");
  await page.getByRole("button", { name: "新建笔记" }).click();
  await page.getByLabel("新待办", { exact: true }).fill("阅读十分钟");
  await page.getByRole("button", { name: "添加待办", exact: true }).click();
  await page.getByRole("checkbox", { name: "阅读十分钟", exact: true }).check();
  const editor = page.getByRole("region", { name: "笔记编辑器" });
  await expect(editor.getByRole("status")).toHaveText("已保存");
  await page.reload();
  await page.getByRole("button", { name: "新笔记", exact: true }).click();
  await expect(page.getByRole("checkbox", { name: "阅读十分钟", exact: true })).toBeChecked();
  await expect(page.getByLabel("笔记正文", { exact: true })).toHaveValue("- [x] 阅读十分钟");
  await page.getByLabel("笔记正文", { exact: true }).fill("- [ ] 阅读十分钟\n保留说明");
  await expect(page.getByRole("checkbox", { name: "阅读十分钟", exact: true })).not.toBeChecked();
  await expect(editor.getByRole("status")).toHaveText("已保存");
});
test("permanent deletion requires confirmation and protects restored notes", async ({ page }) => {
  await page.goto("/child/notebook");
  await page.getByRole("button", { name: "新建笔记" }).click();
  await page.getByLabel("笔记标题", { exact: true }).fill("待清理笔记");
  await expect(page.getByRole("status").filter({ hasText: "已保存" })).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "移入回收站" }).click();
  await page.getByRole("button", { name: "回收站", exact: true }).click();
  await page.getByRole("button", { name: "待清理笔记", exact: true }).click();
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("button", { name: "永久删除笔记" }).click();
  await expect(page.getByRole("button", { name: "恢复笔记", exact: true })).toBeVisible();
  // Simulate another page restoring this same note after the displayed snapshot.
  await page.evaluate(
    () =>
      new Promise<void>((resolve, reject) => {
        const request = indexedDB.open("focuslab.notebook", 1);
        request.onerror = () => reject(request.error);
        request.onsuccess = () => {
          const db = request.result,
            tx = db.transaction("notes", "readwrite"),
            store = tx.objectStore("notes");
          tx.oncomplete = () => {
            db.close();
            resolve();
          };
          tx.onabort = () => {
            db.close();
            reject(tx.error);
          };
          const notes = store.getAll();
          notes.onsuccess = () => {
            const note = notes.result[0];
            store.put({ ...note, deleted: false, revision: note.revision + 1 });
          };
        };
      }),
  );
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "永久删除笔记" }).click();
  await expect(
    page.getByText("只能永久删除回收站笔记；该笔记可能已在其他页面恢复", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "待清理笔记", exact: true }).click();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "移入回收站" }).click();
  await page.getByRole("button", { name: "回收站", exact: true }).click();
  await page.getByRole("button", { name: "待清理笔记", exact: true }).click();
  // A failed write must leave the stored note available for retry.
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.delete;
    IDBObjectStore.prototype.delete = function (...args) {
      if (this.name === "notes") {
        IDBObjectStore.prototype.delete = original;
        throw new Error("模拟删除失败");
      }
      return original.apply(this, args);
    };
  });
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "永久删除笔记" }).click();
  await expect(page.getByText("模拟删除失败", { exact: true })).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "永久删除笔记" }).click();
  await expect(
    page.getByText("已使用 0/1000 条，其中回收站 0 条。", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "回收站", exact: true }).click();
  await expect(page.getByRole("navigation", { name: "笔记列表" }).getByRole("button")).toHaveCount(
    0,
  );
});
test("notebook import rolls back a partially written batch", async ({ page }) => {
  await page.goto("/child/notebook");
  await page.getByText("更多与备份", { exact: true }).click();
  await expect(page.getByLabel("选择笔记备份")).toBeEnabled();
  await page.evaluate(() => {
    const original = IDBObjectStore.prototype.add;
    let calls = 0;
    IDBObjectStore.prototype.add = function (...args) {
      if (this.name === "notes" && ++calls === 2) {
        IDBObjectStore.prototype.add = original;
        throw new DOMException("Simulated quota failure", "QuotaExceededError");
      }
      return original.apply(this, args);
    };
  });
  const notes = [
    "ab722742-5cef-42f0-a68b-6da56778dc10",
    "bb722742-5cef-42f0-a68b-6da56778dc10",
  ].map((id) => ({
    id,
    title: "整批导入",
    body: "正文",
    category: "",
    important: false,
    revision: 1,
    updatedAt: new Date().toISOString(),
    deleted: false,
  }));
  await page.getByLabel("选择笔记备份").setInputFiles({
    name: "notes.json",
    mimeType: "application/json",
    buffer: Buffer.from(
      JSON.stringify({
        format: "focuslab-notebook",
        version: 1,
        exportedAt: new Date().toISOString(),
        notes,
      }),
    ),
  });
  await expect(page.getByText("备份预览：", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "确认导入笔记" }).click();
  await expect(page.getByRole("region", { name: "笔记备份" }).getByRole("alert")).toContainText(
    "Simulated quota failure",
  );
  await page.reload();
  await expect(page.getByRole("button", { name: "新建笔记" })).toBeEnabled();
  await expect(page.getByRole("navigation", { name: "笔记列表" }).getByRole("button")).toHaveCount(
    0,
  );
});
test("notebook autosaves, searches and restores a deleted note", async ({ page }) => {
  await page.goto("/child/notebook");
  await page.getByRole("button", { name: "新建笔记" }).click();
  await page.getByLabel("笔记标题", { exact: true }).fill("复习计划");
  await page.getByLabel("笔记正文", { exact: true }).fill("今天复习数字89");
  await expect(page.getByRole("status").filter({ hasText: "已保存" })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "复习计划", exact: true }).click();
  await expect(page.getByLabel("笔记正文", { exact: true })).toHaveValue("今天复习数字89");
  await page.getByLabel("搜索笔记").fill("找不到");
  await expect(page.getByRole("navigation", { name: "笔记列表" }).getByRole("button")).toHaveCount(
    0,
  );
  await page.getByLabel("搜索笔记").fill("");
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "移入回收站" }).click();
  await page.getByRole("button", { name: "回收站", exact: true }).click();
  await page.getByRole("button", { name: "复习计划", exact: true }).click();
  await page.getByRole("button", { name: "恢复笔记", exact: true }).click();
  await page.getByRole("button", { name: "返回笔记列表" }).click();
  await page.getByRole("button", { name: "复习计划", exact: true }).click();
  await expect(page.getByLabel("笔记正文", { exact: true })).toHaveValue("今天复习数字89");
});

test("notebook backup exports, imports and preserves local conflicts", async ({ page }) => {
  await page.goto("/child/notebook");
  const note = {
    id: "ab722742-5cef-42f0-a68b-6da56778dc10",
    title: "备份计划",
    body: "原始正文",
    category: "学习",
    important: false,
    revision: 8,
    updatedAt: "2026-09-10T00:00:00.000Z",
    deleted: false,
  };
  const buffer = Buffer.from(
    JSON.stringify({
      format: "focuslab-notebook",
      version: 1,
      exportedAt: new Date().toISOString(),
      notes: [note],
    }),
  );
  const upload = async (content: Buffer) => {
    if ((await page.locator("details.notebook-more").getAttribute("open")) === null)
      await page.getByText("更多与备份", { exact: true }).click();
    // setInputFiles does not wait for enabled state, unlike a user click.
    await expect(page.getByLabel("选择笔记备份")).toBeEnabled();
    await page
      .getByLabel("选择笔记备份")
      .setInputFiles({ name: "notes.json", mimeType: "application/json", buffer: content });
  };
  await upload(buffer);
  await expect(page.getByText("备份预览：", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "确认导入笔记" }).click();
  await expect(page.getByRole("status").filter({ hasText: "新增 1 条" })).toBeVisible();
  await page.getByRole("button", { name: "备份计划", exact: true }).click();
  await page.getByLabel("笔记正文", { exact: true }).fill("本地修改");
  await expect(page.getByRole("status").filter({ hasText: "已保存" })).toBeVisible();
  await upload(buffer);
  await expect(page.getByText("备份预览：", { exact: false })).toBeVisible();
  await page.getByRole("button", { name: "确认导入笔记" }).click();
  await expect(
    page.getByRole("status").filter({ hasText: "新增 0 条，保留本地 1 条" }),
  ).toBeVisible();
  const downloadPromise = page.waitForEvent("download");
  await page.getByRole("button", { name: "导出笔记备份" }).click();
  const download = await downloadPromise;
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream!) chunks.push(Buffer.from(chunk));
  const exported = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  expect(exported.notes[0].body).toBe("本地修改");
  await upload(Buffer.from("{bad"));
  await expect(page.getByRole("region", { name: "笔记备份" }).getByRole("alert")).toContainText(
    "无效",
  );
  await expect(page.getByRole("button", { name: "确认导入笔记" })).toHaveCount(0);
  await page.reload();
  await page.getByRole("button", { name: "备份计划", exact: true }).click();
  await expect(page.getByLabel("笔记正文", { exact: true })).toHaveValue("本地修改");
});
