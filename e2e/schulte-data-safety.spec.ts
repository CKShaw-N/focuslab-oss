// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, test } from "@playwright/test";

test("healthy admin settings can be backed up without changing storage", async ({ page }) => {
  expect((await page.request.put("/api/mock-session", { data: { role: "admin" } })).ok()).toBe(
    true,
  );
  await page.goto("/admin/modules/schulte-grid");
  await expect(page.getByRole("heading", { name: "提前备份" })).toBeVisible();
  const before = await page.evaluate(() => localStorage.getItem("focuslab.schulte-grid.v1"));
  expect(before).not.toBeNull();
  const downloaded = page.waitForEvent("download");
  await page.getByRole("button", { name: "下载舒尔特原始数据" }).click();
  const stream = await (await downloaded).createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream!) chunks.push(Buffer.from(chunk));
  const backup = JSON.parse(Buffer.concat(chunks).toString("utf8"));
  expect(backup.raw).toBe(before);
  expect(JSON.parse(backup.raw).schemaVersion).toBe(3);
  expect(await page.evaluate(() => localStorage.getItem("focuslab.schulte-grid.v1"))).toBe(before);
  await expect(page.getByLabel("选择舒尔特恢复文件")).toHaveCount(0);
});

test("admin validates and confirms recovery while keeping the original", async ({ page }) => {
  await page.addInitScript(() => {
    if (localStorage.getItem("focuslab.schulte-grid.v1") === null)
      localStorage.setItem("focuslab.schulte-grid.v1", "damaged-original");
  });
  expect((await page.request.put("/api/mock-session", { data: { role: "admin" } })).ok()).toBe(
    true,
  );
  await page.goto("/admin/modules/schulte-grid");
  const input = page.getByLabel("选择舒尔特恢复文件");
  await expect(input).toBeEnabled();
  await input.setInputFiles({
    name: "invalid.json",
    mimeType: "application/json",
    buffer: Buffer.from("{}"),
  });
  await expect(page.getByRole("alert").filter({ hasText: "未恢复" })).toBeVisible();
  const restored = {
    schemaVersion: 3,
    settings: { enabledSizes: [3], enabledModes: ["standard-sequence"] },
    records: [],
  };
  await expect(input).toBeEnabled();
  await input.setInputFiles({
    name: "valid.json",
    mimeType: "application/json",
    buffer: Buffer.from(JSON.stringify(restored)),
  });
  const confirm = page.getByRole("button", { name: "确认恢复舒尔特数据" });
  await expect(confirm).toBeDisabled();
  await page.getByRole("checkbox", { name: "我已下载原文备份，理解恢复会替换现有数据" }).check();
  page.once("dialog", (dialog) => dialog.dismiss());
  await confirm.click();
  expect(await page.evaluate(() => localStorage.getItem("focuslab.schulte-grid.v1"))).toBe(
    "damaged-original",
  );
  page.once("dialog", (dialog) => dialog.accept());
  await confirm.click();
  await expect(page.getByRole("status").filter({ hasText: "恢复成功" })).toBeVisible();
  const saved = await page.evaluate(() => ({
    current: localStorage.getItem("focuslab.schulte-grid.v1"),
    backups: Object.keys(localStorage)
      .filter((key) => key.startsWith("focuslab.schulte-grid.v1.before-restore."))
      .map((key) => localStorage.getItem(key)),
  }));
  expect(JSON.parse(saved.current!)).toEqual(restored);
  expect(saved.backups).toContain("damaged-original");
  await page.reload();
  await expect(page.getByRole("alert").filter({ hasText: "原始数据已保留" })).toHaveCount(0);
});

for (const raw of [
  "{broken-json",
  JSON.stringify({ schemaVersion: 99, records: ["unrecognized-history"] }),
]) {
  test(`Schulte preserves unsupported data: ${raw}`, async ({ page }) => {
    await page.addInitScript((value) => {
      if (localStorage.getItem("focuslab.schulte-grid.v1") === null)
        localStorage.setItem("focuslab.schulte-grid.v1", value);
    }, raw);
    expect((await page.request.put("/api/mock-session", { data: { role: "child" } })).ok()).toBe(
      true,
    );
    await page.goto("/child/modules/schulte-grid");
    await expect(page.getByRole("alert").filter({ hasText: "原始数据已保留" })).toBeVisible();
    await expect(page.getByRole("button", { name: "开始训练" })).toHaveCount(0);
    const downloadPromise = page.waitForEvent("download");
    await page.getByRole("button", { name: "下载舒尔特原始数据" }).click();
    const download = await downloadPromise;
    const stream = await download.createReadStream();
    const chunks: Buffer[] = [];
    for await (const chunk of stream!) chunks.push(Buffer.from(chunk));
    const backup = JSON.parse(Buffer.concat(chunks).toString("utf8"));
    expect(backup).toMatchObject({
      format: "focuslab-schulte-raw-backup",
      version: 1,
      storageKey: "focuslab.schulte-grid.v1",
      raw,
    });
    expect(Object.keys(backup).sort()).toEqual([
      "exportedAt",
      "format",
      "raw",
      "storageKey",
      "version",
    ]);
    expect(await page.evaluate(() => localStorage.getItem("focuslab.schulte-grid.v1"))).toBe(raw);
    await page.reload();
    await expect(page.getByRole("alert").filter({ hasText: "原始数据已保留" })).toBeVisible();
    expect(await page.evaluate(() => localStorage.getItem("focuslab.schulte-grid.v1"))).toBe(raw);
  });
}
