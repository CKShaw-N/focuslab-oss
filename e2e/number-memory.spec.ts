// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, test, type Page } from "@playwright/test";
import { showFocusControls } from "./support/focus";

const NUMBER_CODE_STORAGE_KEY = "focuslab.number-codes.v1";
const digitAnchors = [
  "足球",
  "蜡烛",
  "天鹅",
  "耳朵",
  "帆船",
  "钩子",
  "大象",
  "斧头",
  "雪人",
  "气球",
] as const;

async function useChildRole(page: Page): Promise<void> {
  const response = await page.request.put("/api/mock-session", { data: { role: "child" } });
  expect(response.ok()).toBe(true);
}

function chineseCode(number: number): string {
  const tens = digitAnchors[Math.floor(number / 10)];
  const ones = digitAnchors[number % 10];
  if (!tens || !ones) throw new Error(`Missing anchors for ${number}`);
  return `${tens}和${ones}`;
}

function numberForChineseCode(value: string): string {
  const [tens, ones] = value.split("和");
  const tensIndex = digitAnchors.findIndex((anchor) => anchor === tens);
  const onesIndex = digitAnchors.findIndex((anchor) => anchor === ones);
  if (tensIndex < 0 || onesIndex < 0) throw new Error(`Unknown code ${value}`);
  return String(tensIndex * 10 + onesIndex).padStart(2, "0");
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript((key) => window.localStorage.removeItem(key), NUMBER_CODE_STORAGE_KEY);
  await useChildRole(page);
});

test("a child can customize, export, and restore a number code", async ({ page }) => {
  await page.goto("/child/modules/number-memory");
  await page.getByRole("button", { name: "编辑 00 编码" }).click();
  await page.getByLabel("中文编码").fill("金色足球");
  await page.getByRole("button", { name: "保存自定义编码" }).click();
  await expect(page.getByText("自定义编码", { exact: true })).toBeVisible();

  await page.getByText("备份与迁移", { exact: true }).click();
  await page.getByRole("button", { name: "生成导出 JSON" }).click();
  await expect(page.getByLabel("导出 JSON")).toHaveValue(/"number": 0/);
  await page.getByRole("button", { name: "恢复这条默认编码" }).click();
  await page.getByRole("button", { name: "恢复默认", exact: true }).click();
  await expect(page.getByText("系统默认", { exact: true })).toBeVisible();
  await expect(page.getByRole("heading", { name: "足球和足球" })).toBeVisible();
});

test("number-to-image and image-to-number training use the active codes", async ({ page }) => {
  await page.goto("/child/modules/number-memory");
  await page.getByRole("tab", { name: "选择训练" }).click();
  await page.getByRole("button", { name: "开始选择训练" }).click();

  const numberText = await page.locator(".number-choice-prompt > strong").textContent();
  const targetNumber = Number(numberText);
  await page.getByRole("button", { name: `选择图像 ${chineseCode(targetNumber)}` }).click();
  await expect(page.getByRole("status")).toContainText("回答正确");

  await page.getByLabel("选择训练模式").selectOption("image-to-number");
  const imageLabel = await page
    .locator(".number-choice-prompt [role='img']")
    .getAttribute("aria-label");
  const chinese = imageLabel?.replace("待识别图像 ", "") ?? "";
  await page.getByRole("button", { name: `选择数字 ${numberForChineseCode(chinese)}` }).click();
  await expect(page.getByRole("status")).toContainText("回答正确");
});

test("continuous numbers support forward and reverse recall", async ({ page }) => {
  await page.goto("/child/modules/number-memory");
  await page.getByRole("tab", { name: "连续数字" }).click();
  await page.getByRole("button", { name: "开始连续数字训练" }).click();

  const forwardSequence =
    (await page.getByRole("group", { name: "待记忆数字序列" }).getAttribute("data-sequence")) ?? "";
  await page.getByRole("button", { name: "开始回忆" }).click();
  await page.getByLabel("按顺序输入").fill(forwardSequence);
  await page.getByRole("button", { name: "检查答案" }).click();
  await expect(page.getByRole("status")).toContainText("回答正确");
  await page.getByRole("button", { name: "下一组" }).click();

  await page.getByLabel("回忆方向").selectOption("sequence-reverse");
  const reverseSequence =
    (await page.getByRole("group", { name: "待记忆数字序列" }).getAttribute("data-sequence")) ?? "";
  const reverseAnswer = reverseSequence.split(" ").reverse().join(" ");
  await page.getByRole("button", { name: "开始回忆" }).click();
  await page.getByLabel("按倒序输入").fill(reverseAnswer);
  await page.getByRole("button", { name: "检查答案" }).click();
  await expect(page.getByRole("status")).toContainText("回答正确");
});

for (const viewport of [
  { width: 375, height: 667 },
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1366, height: 768 },
]) {
  test(`focus training retains recall input at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("/child/modules/number-memory");
    await page.getByRole("tab", { name: "连续数字" }).click();
    await page.getByRole("button", { name: "开始连续数字训练" }).click();
    const dialog = page.getByRole("dialog", { name: "连续数字训练专注训练" });
    await expect(dialog).toBeVisible();
    await expect(dialog).toBeFocused();
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "显示控制按钮" })).toBeFocused();
    await page.keyboard.press("Enter");
    await page.keyboard.press("Tab");
    await expect(page.getByRole("button", { name: "暂停并返回" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "继续连续数字训练" })).toBeFocused();
    await page.keyboard.press("Enter");
    await expect(page.getByRole("button", { name: "开始回忆" })).toBeInViewport();
    await page.getByRole("button", { name: "开始回忆" }).click();
    await page.getByLabel("按顺序输入").fill("01 02");
    await expect(page.getByRole("button", { name: "检查答案" })).toBeInViewport();
    await showFocusControls(page);
    await page.getByRole("button", { name: "暂停并返回" }).click();
    await expect(dialog).toHaveCount(0);
    await expect(page.locator("body")).not.toHaveCSS("overflow", "hidden");
    await page.getByRole("button", { name: "继续连续数字训练" }).click();
    await expect(page.getByLabel("按顺序输入")).toHaveValue("01 02");
    expect(await dialog.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
      true,
    );
    await showFocusControls(page);
    await page.getByRole("button", { name: "暂停并返回" }).click();
    await page.getByRole("tab", { name: "选择训练" }).click();
    await page.getByRole("button", { name: "开始选择训练" }).click();
    const choice = page.getByRole("dialog", { name: "选择训练专注训练" });
    await expect(choice).toBeVisible();
    await expect(page.locator(".number-choice-prompt")).toBeInViewport();
    expect(await choice.evaluate((element) => element.scrollWidth <= element.clientWidth)).toBe(
      true,
    );
  });
}

test("unsafe number-code JSON is rejected", async ({ page }) => {
  await page.goto("/child/modules/number-memory");
  await page.getByText("备份与迁移", { exact: true }).click();
  await page.getByLabel("导入 JSON").fill("not-json");
  await page.getByRole("button", { name: "导入并合并" }).click();
  await expect(page.getByRole("alert").filter({ hasText: "导入内容不是有效 JSON" })).toBeVisible();
});

test("local image persists, is used in training, and survives invalid uploads", async ({
  page,
}) => {
  await page.goto("/child/modules/number-memory");
  const data = await page.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 8;
    canvas.height = 8;
    const context = canvas.getContext("2d")!;
    context.fillStyle = "red";
    context.fillRect(0, 0, 8, 8);
    return canvas.toDataURL("image/png").split(",")[1];
  });
  const file = { name: "code.png", mimeType: "image/png", buffer: Buffer.from(data!, "base64") };
  const upload = page.getByLabel("上传本地编码图片");
  await upload.setInputFiles(file);
  await expect(page.getByText("图片已保存在本浏览器", { exact: true })).toBeVisible();
  const picture = page.getByRole("region", { name: "当前数字编码详情" }).locator("img");
  await expect(picture).toHaveAttribute("src", /^blob:/);
  await page.reload();
  await expect(picture).toHaveAttribute("src", /^blob:/);
  await upload.setInputFiles({
    name: "bad.png",
    mimeType: "image/png",
    buffer: Buffer.from("broken"),
  });
  await expect(page.getByRole("alert").filter({ hasText: "无法解码" })).toBeVisible();
  await expect(picture).toHaveAttribute("src", /^blob:/);
  await page.evaluate(() => {
    IDBObjectStore.prototype.put = function () {
      throw new DOMException("test quota", "QuotaExceededError");
    };
  });
  await upload.setInputFiles(file);
  await expect(page.getByRole("alert").filter({ hasText: "原图片仍保留" })).toBeVisible();
  await page.reload();
  await expect(picture).toHaveAttribute("src", /^blob:/);
  await page.evaluate(() => {
    Math.random = () => 0;
  });
  await page.getByRole("button", { name: "编辑 00 编码" }).click();
  await page.getByRole("button", { name: "保存自定义编码" }).click();
  await expect(page.getByRole("dialog", { name: "编辑 00 编码" })).toHaveCount(0);
  await page.getByRole("tab", { name: "选择训练" }).click();
  await page.getByRole("button", { name: "开始选择训练" }).click();
  await expect(
    page.getByRole("button", { name: "选择图像 足球和足球" }).locator("img"),
  ).toHaveAttribute("src", /^blob:/);
  await showFocusControls(page);
  await page.getByRole("button", { name: "暂停并返回" }).click();
  await page.getByRole("tab", { name: "编码管理" }).click();
  const downloadEvent = page.waitForEvent("download");
  await page.getByText("备份与迁移", { exact: true }).click();
  await page.getByRole("button", { name: "下载图片与编码备份" }).click();
  const download = await downloadEvent;
  const stream = await download.createReadStream();
  const chunks: Buffer[] = [];
  for await (const chunk of stream) chunks.push(Buffer.from(chunk));
  const backup = Buffer.concat(chunks);
  await page.getByRole("button", { name: "移除本地图片" }).click();
  await page.getByRole("button", { name: "确认移除图片" }).click();
  await expect(picture).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "足球和足球" })).toBeVisible();
  await page
    .getByLabel("选择联合备份文件")
    .setInputFiles({ name: "backup.json", mimeType: "application/json", buffer: backup });
  await expect(page.getByText(/预览：1 条文字编码，1 张图片/)).toBeVisible();
  await expect(picture).toHaveCount(0);
  await page.getByRole("button", { name: "确认恢复联合备份" }).click();
  await expect(page.getByText(/联合备份恢复完成/)).toBeVisible();
  await expect(picture).toHaveAttribute("src", /^blob:/);
});
