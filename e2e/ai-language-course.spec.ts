// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, test } from "@playwright/test";
import { openFold } from "./support/focus";

test("edited AI course preserves original reply and becomes a playable four-item course", async ({
  page,
}) => {
  await page.request.put("/api/mock-session", { data: { role: "parent" } });
  const content = {
    kind: "language",
    title: "原始课程",
    items: Array.from({ length: 4 }, (_, i) => ({
      expression: `Word ${i + 1}`,
      meaning: "示例",
      example: "An example.",
      practiceQuestion: `输入 yes ${i + 1}`,
      answer: `yes ${i + 1}`,
    })),
  };
  await page.route("https://model.example/v1/chat/completions", (route) =>
    route.fulfill({
      contentType: "application/json",
      body: JSON.stringify({
        choices: [{ finish_reason: "stop", message: { content: JSON.stringify(content) } }],
      }),
    }),
  );
  await page.goto("/parent/ai-chat");
  await page.getByLabel("接口基础地址").fill("https://model.example/v1");
  await page.getByLabel("模型名称", { exact: true }).fill("test");
  await page.getByRole("checkbox").check();
  await page.getByRole("button", { name: "生成语言课程", exact: true }).click();
  await page.getByRole("button", { name: "发送", exact: true }).click();
  await page.getByRole("button", { name: "编辑副本", exact: true }).click();
  await page.getByLabel("内容标题").fill("我的四词课程");
  await page.getByRole("button", { name: "保留编辑副本" }).click();
  await expect(page.getByText(JSON.stringify(content), { exact: true })).toBeVisible();
  page.on("dialog", (dialog) => dialog.accept());
  const copy = page
    .locator("article")
    .filter({ has: page.getByRole("heading", { name: "本地编辑副本（未发送给 AI）" }) });
  await copy.getByRole("button", { name: "创建语言课程", exact: true }).click();
  await expect(page.getByRole("status")).toContainText("已创建语言课程");
  await expect(copy.getByRole("button", { name: "创建语言课程", exact: true })).toBeDisabled();
  await page.request.put("/api/mock-session", { data: { role: "child" } });
  await page.goto("/child/modules/language-learning");
  await page
    .getByRole("combobox", { name: "课程", exact: true })
    .selectOption({ label: "我的四词课程 · 4 个词句" });
  await page.getByRole("button", { name: "开始学习", exact: true }).click();
  for (let i = 0; i < 3; i++) await page.getByRole("button", { name: "下一个词句" }).click();
  await page.getByRole("button", { name: "开始回忆" }).click();
  for (let i = 1; i <= 4; i++) {
    // Recall is shuffled; each question says which answer it wants.
    const prompt = (await page.locator(".language-panel h2").textContent())!;
    await page.getByLabel("你的答案").fill(prompt.replace("输入 ", "").trim());
    await page.getByRole("button", { name: "检查答案" }).click();
    await page.getByRole("button", { name: i === 4 ? "查看结果" : "下一题" }).click();
  }
  await expect(page.getByText("答对 4 / 4 题")).toBeVisible();
  await expect(page.getByRole("status")).toHaveText("学习记录已自动保存");
  await page.reload();
  await openFold(page, "最近学习记录");
  await expect(page.getByText(/我的四词课程 · 4\/4 题/)).toBeVisible();
});
