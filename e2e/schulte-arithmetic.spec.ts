// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, test } from "@playwright/test";
import { SCHULTE_TRAINING_MODES } from "../src/modules/schulte-grid/constants";

// Parse only the finite, generated formats; never evaluate arbitrary JavaScript.
function answerFor(label: string): number {
  const fraction = /^(\d+)\/(\d+)\+(\d+)\/(\d+)$/.exec(label);
  if (fraction)
    return Number(fraction[1]) / Number(fraction[2]) + Number(fraction[3]) / Number(fraction[4]);
  const square = /^(\d+)²(?:−(\d+))?$/.exec(label);
  if (square) return Number(square[1]) ** 2 - Number(square[2] ?? 0);
  const binary = /^(\d+)([+−×÷])(\d+)$/.exec(label);
  if (!binary) throw new Error(`Unexpected expression: ${label}`);
  const left = Number(binary[1]),
    right = Number(binary[3]);
  switch (binary[2]) {
    case "+":
      return left + right;
    case "−":
      return left - right;
    case "×":
      return left * right;
    default:
      return left / right;
  }
}

for (const kind of ["add-subtract", "multiply-divide", "mixed", "squares", "fractions"]) {
  test(`arithmetic ${kind} completes and saves on mobile`, async ({ page }) => {
    await page.setViewportSize({ width: 390, height: 844 });
    await page.addInitScript(
      (modes) => {
        localStorage.setItem(
          "focuslab.schulte-grid.v1",
          JSON.stringify({
            schemaVersion: 3,
            settings: { enabledSizes: [3, 5], enabledModes: modes },
            records: [],
          }),
        );
      },
      [...SCHULTE_TRAINING_MODES],
    );
    expect((await page.request.put("/api/mock-session", { data: { role: "child" } })).ok()).toBe(
      true,
    );
    await page.goto("/child/modules/schulte-grid");
    await page.getByRole("button", { name: "更多设置" }).click();
    await page.getByLabel("训练模式").selectOption(`arithmetic-${kind}`);
    await expect(page.getByLabel("方格尺寸")).toHaveValue("3");
    await expect(page.getByRole("option", { name: "5×5" })).toBeDisabled();
    await page.getByRole("button", { name: "开始训练" }).click();
    const dialog = page.getByRole("dialog", { name: "舒尔特专注训练" });
    await expect(dialog).toBeVisible();
    const grid = dialog.getByRole("group", { name: "3乘3舒尔特方格" });
    const labels = await grid.getByRole("button").allTextContents();
    expect(labels).toHaveLength(9);
    const sorted = labels
      .map((label) => ({ label, answer: answerFor(label) }))
      .sort((a, b) => a.answer - b.answer);
    for (let index = 0; index < sorted.length; index++)
      expect(sorted[index]!.answer).toBeCloseTo(index + 1, 8);
    const bounds = await grid.boundingBox();
    expect(bounds).not.toBeNull();
    expect(bounds!.x).toBeGreaterThanOrEqual(0);
    expect(bounds!.y).toBeGreaterThanOrEqual(0);
    expect(bounds!.x + bounds!.width).toBeLessThanOrEqual(391);
    expect(bounds!.y + bounds!.height).toBeLessThanOrEqual(845);
    for (const item of sorted)
      await grid.getByRole("button", { name: `算式 ${item.label}`, exact: true }).click();
    await expect(page.getByRole("heading", { name: "做完啦！" })).toBeVisible();
    await expect(page.getByText("成绩已自动保存")).toBeVisible();
    const record = await page.evaluate(
      () => JSON.parse(localStorage.getItem("focuslab.schulte-grid.v1")!).records[0],
    );
    expect(record).toMatchObject({
      mode: `arithmetic-${kind}`,
      gridSize: 3,
      correctClicks: 9,
      errors: 0,
    });
  });
}
