// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, test, type Page } from "@playwright/test";
import { openFocusNotes, showFocusControls } from "./support/focus";

const ARITHMETIC_STORAGE_KEY = "focuslab.arithmetic.v1";

async function useChildRole(page: Page): Promise<void> {
  const response = await page.request.put("/api/mock-session", { data: { role: "child" } });
  expect(response.ok()).toBe(true);
}

async function configureOneQuestion(page: Page, operation: string): Promise<void> {
  await page.getByRole("button", { name: "调整题目" }).click();
  await page.getByLabel("运算类型").selectOption(operation);
  await page.getByLabel("题目数量").fill("1");
  await page.getByRole("button", { name: "开始心算训练" }).click();
}

function solvePrompt(prompt: string): { readonly value: string; readonly remainder: string } {
  const match = prompt.match(/^(-?\d+) ([+−×÷]) (-?\d+) = \?$/);
  if (!match) throw new Error(`Unknown arithmetic prompt: ${prompt}`);
  const left = Number(match[1]);
  const operation = match[2];
  const right = Number(match[3]);
  if (operation === "+") return { value: String(left + right), remainder: "" };
  if (operation === "−") return { value: String(left - right), remainder: "" };
  if (operation === "×") return { value: String(left * right), remainder: "" };
  return { value: String(Math.trunc(left / right)), remainder: String(Math.abs(left % right)) };
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript((key) => {
    if (window.sessionStorage.getItem("arithmetic-test-initialized")) return;
    window.localStorage.removeItem(key);
    window.localStorage.removeItem("focuslab.arithmetic.draft.v1");
    window.sessionStorage.setItem("arithmetic-test-initialized", "true");
  }, ARITHMETIC_STORAGE_KEY);
  await useChildRole(page);
});

test("a child can complete an arithmetic question with Enter", async ({ page }) => {
  await page.goto("/child/modules/arithmetic");
  await configureOneQuestion(page, "add");
  const prompt = (await page.locator(".arithmetic-question").textContent()) ?? "";
  const answer = solvePrompt(prompt);
  await page.getByLabel("你的答案").fill(answer.value);
  await page.getByLabel("你的答案").press("Enter");
  await expect(page.getByRole("heading", { name: "这组心算完成了" })).toBeVisible();
  await expect(page.getByText("100%", { exact: true })).toBeVisible();
  await expect
    .poll(() =>
      page.evaluate(
        (key) => JSON.parse(window.localStorage.getItem(key) ?? "{}").records?.length ?? 0,
        ARITHMETIC_STORAGE_KEY,
      ),
    )
    .toBe(1);
});

test("mobile focus mode shows the question immediately and preserves notes when paused", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 667 });
  await page.goto("/child/modules/arithmetic");
  await configureOneQuestion(page, "add");
  const focus = page.getByRole("dialog", { name: "心算专注训练" });
  await expect(focus).toBeVisible();
  const question = await focus.locator(".arithmetic-question").boundingBox();
  const submit = await focus.getByRole("button", { name: "提交答案（Enter）" }).boundingBox();
  expect(question && question.y >= 0 && question.y + question.height < 667).toBeTruthy();
  expect(submit && submit.y >= 0 && submit.y + submit.height < 667).toBeTruthy();
  await openFocusNotes(focus);
  await focus.getByLabel("草稿笔记", { exact: true }).fill("保留思路500");
  await showFocusControls(focus);
  await focus.getByRole("button", { name: "暂停并返回设置" }).click();
  await expect(focus).toHaveCount(0);
  await page.getByRole("button", { name: "恢复上次训练" }).click();
  await expect(focus.getByLabel("草稿笔记", { exact: true })).toHaveValue("保留思路500");
  const prompt = (await focus.locator(".arithmetic-question").textContent()) ?? "";
  await focus.getByLabel("你的答案").fill(solvePrompt(prompt).value);
  await focus.getByRole("button", { name: "提交答案（Enter）" }).click();
  await expect(focus).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "这组心算完成了" })).toBeVisible();
  expect(await page.evaluate(() => document.body.style.overflow)).not.toBe("hidden");
});

test("refresh restores the active question and unsent scratch text", async ({ page }) => {
  await page.goto("/child/modules/arithmetic");
  await configureOneQuestion(page, "add");
  const prompt = (await page.locator(".arithmetic-question").textContent()) ?? "";
  await openFocusNotes(page);
  await page.getByLabel("草稿笔记", { exact: true }).fill("刷新后保留\n500");
  await expect(page.getByText("进度与草稿已保存到本机", { exact: true })).toBeVisible();
  await page.reload();
  await page.getByRole("button", { name: "恢复上次训练" }).click();
  await expect(page.locator(".arithmetic-question")).toHaveText(prompt);
  await expect(page.getByLabel("草稿笔记", { exact: true })).toHaveValue("刷新后保留\n500");
  await page.getByLabel("你的答案").fill(solvePrompt(prompt).value);
  await page.getByLabel("你的答案").press("Enter");
  await expect(page.getByRole("button", { name: "再来一次" })).toBeEnabled();
  await page.reload();
  await expect(page.getByRole("button", { name: "开始心算训练" })).toBeVisible();
  await expect(page.getByRole("button", { name: "恢复上次训练" })).toHaveCount(0);
});

test("corrupt recovery data can be backed up and cleared with confirmation", async ({ page }) => {
  await page.goto("/child/modules/arithmetic");
  await page.evaluate(() => localStorage.setItem("focuslab.arithmetic.draft.v1", "broken-draft"));
  await page.reload();
  await expect(page.getByRole("button", { name: "开始心算训练" })).toBeDisabled();
  const downloading = page.waitForEvent("download");
  await page.getByRole("button", { name: "下载恢复记录备份" }).click();
  const download = await downloading;
  expect(download.suggestedFilename()).toBe("focuslab-arithmetic-draft-backup.txt");
  expect(await download.failure()).toBeNull();
  page.once("dialog", (dialog) => dialog.dismiss());
  await page.getByRole("button", { name: "清除无法读取的恢复记录" }).click();
  expect(await page.evaluate(() => localStorage.getItem("focuslab.arithmetic.draft.v1"))).toBe(
    "broken-draft",
  );
  page.once("dialog", (dialog) => dialog.accept());
  await page.getByRole("button", { name: "清除无法读取的恢复记录" }).click();
  await expect(page.getByRole("button", { name: "开始心算训练" })).toBeEnabled();
});

test("another tab resuming training pauses the original tab without losing its notes", async ({
  page,
  context,
}) => {
  await page.goto("/child/modules/arithmetic");
  await configureOneQuestion(page, "add");
  await openFocusNotes(page);
  await page.getByLabel("草稿笔记", { exact: true }).fill("原页面笔记");
  await expect(page.getByText("进度与草稿已保存到本机", { exact: true })).toBeVisible();
  const other = await context.newPage();
  try {
    await other.goto("/child/modules/arithmetic");
    await other.getByRole("button", { name: "恢复上次训练" }).click();
    await openFocusNotes(other);
    await other.getByLabel("草稿笔记", { exact: true }).fill("另一页面的新笔记");
    await expect(page.getByRole("heading", { name: "另一个页面已更改心算进度" })).toBeVisible();
    await expect(page.getByRole("button", { name: "提交答案（Enter）" })).toBeDisabled();
    await expect(page.getByLabel("此页草稿笔记（可复制）")).toHaveValue("原页面笔记");
    await expect(other.getByRole("button", { name: "提交答案（Enter）" })).toBeEnabled();
    expect(
      await other.evaluate(
        () => JSON.parse(localStorage.getItem("focuslab.arithmetic.draft.v1") ?? "{}").note,
      ),
    ).toBe("另一页面的新笔记");
  } finally {
    await other.close();
  }
});

test("wrong answers reappear and remain available for explicit retry", async ({ page }) => {
  await page.goto("/child/modules/arithmetic");
  await configureOneQuestion(page, "add");
  const prompt = (await page.locator(".arithmetic-question").textContent()) ?? "";
  const answer = solvePrompt(prompt);
  await page.getByLabel("你的答案").fill(String(Number(answer.value) + 1));
  await page.getByLabel("你的答案").press("Enter");
  await expect(page.getByRole("status")).toContainText("答对 0 题，答错 1 题");
  await page.getByRole("button", { name: "重练本轮错题" }).click();
  await expect(page.getByText("错题重练", { exact: true })).toBeVisible();
  await page.getByLabel("你的答案").fill(answer.value);
  await page.getByLabel("你的答案").press("Enter");
  await page.getByRole("button", { name: "重练本轮错题" }).click();
  await expect(page.getByText("错题重练", { exact: true })).toBeVisible();
});

test("remainder division and invalid settings are handled safely", async ({ page }) => {
  await page.goto("/child/modules/arithmetic");
  await page.getByRole("button", { name: "调整题目" }).click();
  await page.getByLabel("最小数值").fill("20");
  await page.getByLabel("最大数值").fill("10");
  await page.getByRole("button", { name: "开始心算训练" }).click();
  await expect(
    page.getByRole("alert").filter({ hasText: "最小数值不能大于最大数值" }),
  ).toContainText("最小数值不能大于最大数值");

  await page.getByLabel("最小数值").fill("1");
  await page.getByLabel("最大数值").fill("20");
  await page.getByLabel("运算类型").selectOption("divide");
  await page.getByRole("switch", { name: "允许除法余数" }).click();
  await page.getByLabel("题目数量").fill("1");
  await page.getByRole("button", { name: "开始心算训练" }).click();
  const prompt = (await page.locator(".arithmetic-question").textContent()) ?? "";
  const answer = solvePrompt(prompt);
  await page.getByLabel("你的答案").fill(answer.value);
  await page.getByLabel("余数").fill(answer.remainder);
  await page.getByLabel("余数").press("Enter");
  await expect(page.getByText("100%", { exact: true })).toBeVisible();
});

test("scratch notes support multiline input and mistakes can be reinforced on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/child/modules/arithmetic");
  await configureOneQuestion(page, "multiply");
  const prompt = (await page.locator(".arithmetic-question").textContent()) ?? "";
  const answer = solvePrompt(prompt);
  await openFocusNotes(page);
  await page.getByLabel("草稿笔记", { exact: true }).fill("500");
  await page.getByLabel("草稿笔记", { exact: true }).press("Enter");
  await expect(page.getByLabel("你的答案")).toBeVisible();
  await page.getByLabel("草稿笔记", { exact: true }).fill("500\n再检查一次");
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(
    true,
  );
  await page.getByLabel("你的答案").fill(String(Number(answer.value) + 1));
  await page.getByLabel("你的答案").press("Enter");
  await expect(page.getByRole("status")).toContainText("答对 0 题，答错 1 题");
  await page.getByText("看详细成绩", { exact: true }).click();
  await page.getByText("查看本轮草稿笔记", { exact: true }).click();
  await expect(page.getByText(/再检查一次/)).toBeVisible();
  await page.getByRole("button", { name: "再来一次" }).click();
  await page.getByRole("button", { name: "开始错题强化" }).click();
  await expect(page.locator(".arithmetic-question")).toHaveText(prompt);
  await expect(page.getByLabel("草稿笔记", { exact: true })).toHaveValue("");
  await page.getByLabel("你的答案").fill(answer.value);
  await page.getByLabel("你的答案").press("Enter");
  await page.getByRole("button", { name: "再来一次" }).click();
  await expect(page.getByRole("button", { name: "开始错题强化" })).toHaveCount(0);
});
