// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, test } from "@playwright/test";
import { openFold, showFocusControls } from "./support/focus";

test("mobile language learning saves results and retries only incorrect items", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.request.put("/api/mock-session", { data: { role: "child" } });
  await page.goto("/child/modules/language-learning");
  await page.getByRole("button", { name: "开始学习", exact: true }).click();
  for (let i = 0; i < 7; i++) await page.getByRole("button", { name: "下一个词句" }).click();
  await page.getByRole("button", { name: "开始回忆" }).click();
  // Recall is shuffled, so answer by the question on screen.
  const answers: Record<string, string> = {
    "用英语说：你好": "HELLO!",
    "用英语说：谢谢你": "wrong",
    "用英语说：早上好": "good morning",
    "用英语说：再见": "bye",
    "用英语说：晚安": "good night",
    "用英语说：你好吗？": "how are you",
    "用英语说：我很好。": "I’m fine.",
    "用英语说：对不起": "sorry",
  };
  for (let i = 0; i < 8; i++) {
    const prompt = (await page.locator(".language-panel h2").textContent())!.trim();
    await page.getByLabel("你的答案").fill(answers[prompt]!);
    await page.getByRole("button", { name: "检查答案" }).click();
    await page.getByRole("button", { name: i === 7 ? "查看结果" : "下一题" }).click();
  }
  await expect(page.getByText("答对 7 / 8 题")).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("学习记录已自动保存");
  await page.getByRole("button", { name: "只练错题" }).click();
  await expect(page.getByRole("heading", { name: "Thank you", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "开始回忆" }).click();
  await page.getByLabel("你的答案").fill("thanks");
  await page.getByRole("button", { name: "检查答案" }).click();
  await page.getByRole("button", { name: "查看结果" }).click();
  await expect(page.getByRole("status")).toHaveText("学习记录已自动保存");
  await page.reload();
  await openFold(page, "最近学习记录");
  await expect(page.getByText(/日常问候 · 7\/8 题/)).toBeVisible();
  await expect(page.getByText(/日常问候 · 1\/1 题/)).toBeVisible();
  await page.getByRole("combobox", { name: "课程", exact: true }).selectOption("1");
  await page.getByRole("button", { name: "复习这次错题（1）", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Thank you", exact: true })).toBeVisible();
  await page.getByRole("button", { name: "开始回忆" }).click();
  await page.getByLabel("你的答案").fill("thanks");
  await page.getByRole("button", { name: "检查答案" }).click();
  await page.getByRole("button", { name: "查看结果" }).click();
  await expect(page.getByRole("status")).toHaveText("学习记录已自动保存");
  const records = await page.evaluate(
    () => JSON.parse(localStorage.getItem("focuslab.language-learning.v1")!).records,
  );
  expect(records).toHaveLength(3);
  expect(
    records[0].attempts.filter((attempt: { correct: boolean }) => !attempt.correct),
  ).toHaveLength(1);
  expect(records[2].lessonId).toBe("greetings");
  expect(records[2].attempts).toHaveLength(1);
  await page.getByRole("button", { name: "返回课程" }).click();
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
  await page.screenshot({ path: "test-results/language-learning-mobile.png", fullPage: true });
});

test("course search and ending a session preserve the saved library", async ({ page }) => {
  await page.request.put("/api/mock-session", { data: { role: "child" } });
  await page.goto("/child/modules/language-learning");
  const search = page.getByRole("searchbox", { name: "搜索课程或词句" });
  await search.fill("water");
  await expect(page.getByText("找到 1 个课程，选好后再开始。")).toBeVisible();
  await page.getByRole("combobox", { name: "课程", exact: true }).selectOption("1");
  await search.fill("无匹配词句");
  await expect(page.getByText("找到 0 个课程，选好后再开始。")).toBeVisible();
  await search.fill("");
  await page.getByRole("button", { name: "开始学习", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Book", exact: true })).toBeVisible();
  page.once("dialog", (dialog) => dialog.dismiss());
  await showFocusControls(page);
  await page.getByRole("button", { name: "结束本轮练习" }).click();
  await expect(page.getByRole("heading", { name: "Book", exact: true })).toBeVisible();
  page.once("dialog", (dialog) => dialog.accept());
  await showFocusControls(page);
  await page.getByRole("button", { name: "结束本轮练习" }).click();
  await expect(page.getByRole("heading", { name: "换一课" })).toBeVisible();
  expect(
    await page.evaluate(() => localStorage.getItem("focuslab.language-learning.v1")),
  ).toBeNull();
});

test("missing historical course keeps records but disables wrong-item review", async ({ page }) => {
  await page.request.put("/api/mock-session", { data: { role: "child" } });
  await page.addInitScript(() =>
    localStorage.setItem(
      "focuslab.language-learning.v1",
      JSON.stringify({
        schemaVersion: 1,
        records: [
          {
            id: "ca16b36a-5320-443d-a0a0-c655020a5639",
            lessonId: "ai-4f91a3bb-e4c4-44e9-8f96-88ca42b357de",
            lessonTitle: "已删除课程",
            completedAt: new Date().toISOString(),
            seconds: 10,
            attempts: [{ itemIndex: 0, answer: "wrong", correct: false }],
          },
        ],
      }),
    ),
  );
  await page.goto("/child/modules/language-learning");
  await openFold(page, "最近学习记录");
  await expect(page.getByRole("button", { name: "复习这次错题（1）", exact: true })).toBeDisabled();
  await expect(page.getByText("原课程已删除或内容不匹配，历史成绩仍保留。")).toBeVisible();
  await expect(page.getByText(/已删除课程 · 0\/1 题/)).toBeVisible();
});

test("language session stops when the guardian time limit is reached", async ({ page }) => {
  await page.request.put("/api/mock-session", { data: { role: "child" } });
  await page.clock.install();
  await page.goto("/child/modules/language-learning");
  await page.getByRole("button", { name: "开始学习", exact: true }).click();
  await page.clock.fastForward(61 * 60 * 1000);
  await expect(page.getByRole("alert").filter({ hasText: "已达到训练时限" })).toBeVisible();
  await expect(page.getByRole("button", { name: "下一个词句" })).toBeDisabled();
});

test("corrupted language history is retained and blocks new writes", async ({ page }) => {
  await page.request.put("/api/mock-session", { data: { role: "child" } });
  await page.addInitScript(() => localStorage.setItem("focuslab.language-learning.v1", "{broken"));
  await page.goto("/child/modules/language-learning");
  await expect(page.getByRole("alert").filter({ hasText: "原数据未修改" })).toBeVisible();
  await expect(page.getByRole("button", { name: "开始学习", exact: true })).toBeDisabled();
  expect(await page.evaluate(() => localStorage.getItem("focuslab.language-learning.v1"))).toBe(
    "{broken",
  );
});
