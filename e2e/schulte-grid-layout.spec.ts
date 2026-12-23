// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, test, type Page } from "@playwright/test";
import { showFocusControls } from "./support/focus";

const SCHULTE_STORAGE_KEY = "focuslab.schulte-grid.v1";
const SCHULTE_STORAGE_VALUE = JSON.stringify({
  schemaVersion: 3,
  settings: {
    enabledSizes: [3, 4, 5, 6, 8, 10, 15],
    enabledModes: [
      "standard-sequence",
      "reverse-sequence",
      "random-target",
      "odd-even-alternating",
      "color-rule",
      "alphabet-sequence",
      "number-letter-alternating",
      "distraction-free",
    ],
  },
  records: [],
});

const requiredViewports = [
  { width: 390, height: 844 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
  { width: 1366, height: 768 },
  { width: 1920, height: 1080 },
] as const;

async function seedSchulteSettings(page: Page): Promise<void> {
  await page.addInitScript(
    ({ key, value }) => {
      if (window.localStorage.getItem(key) === null) {
        window.localStorage.setItem(key, value);
      }
    },
    {
      key: SCHULTE_STORAGE_KEY,
      value: SCHULTE_STORAGE_VALUE,
    },
  );
}

async function useRole(page: Page, role: "child" | "parent" | "admin"): Promise<void> {
  const response = await page.request.put("/api/mock-session", { data: { role } });
  expect(response.ok()).toBe(true);
}

test.beforeEach(async ({ page }) => {
  await seedSchulteSettings(page);
  await useRole(page, "child");
});

for (const viewport of [
  { width: 390, height: 844 },
  { width: 375, height: 667 },
  { width: 768, height: 1024 },
  { width: 1024, height: 768 },
]) {
  test(`starting opens a focused screen without scrolling at ${viewport.width}x${viewport.height}`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await page.goto("/child/modules/schulte-grid");
    await page.getByRole("button", { name: "更多设置" }).click();
    await page.getByLabel("方格尺寸").selectOption("15");
    await page.getByRole("button", { name: "开始训练", exact: true }).click();
    const focus = page.getByRole("dialog", { name: "舒尔特专注训练" });
    await expect(focus).toBeVisible();
    await expect(page.getByLabel("方格尺寸")).toBeHidden();
    if (viewport.width >= 768) {
      const statusBounds = await focus.locator(".schulte-trainer__status").boundingBox();
      expect(statusBounds!.height).toBeLessThanOrEqual(44);
      const actions = focus.locator(".schulte-trainer__actions .button");
      for (const action of await actions.all()) {
        expect((await action.boundingBox())!.height).toBeGreaterThanOrEqual(44);
      }
    }
    await expect
      .poll(async () => {
        const box = await focus.locator(".schulte-grid").boundingBox();
        return Boolean(
          box &&
          box.y >= 0 &&
          box.x >= 0 &&
          box.y + box.height <= viewport.height &&
          box.x + box.width <= viewport.width,
        );
      })
      .toBe(true);
    await expect(focus.getByRole("button", { name: "数字 1", exact: true })).toBeVisible();
    page.once("dialog", (dialog) => dialog.dismiss());
    await showFocusControls(focus);
    await focus.getByRole("button", { name: "退出训练", exact: true }).click();
    // Choosing to stay carries the round on.
    await expect(focus.getByRole("button", { name: "数字 1", exact: true })).toBeVisible();
    page.once("dialog", (dialog) => dialog.accept());
    await showFocusControls(focus);
    await focus.getByRole("button", { name: "退出训练", exact: true }).click();
    await expect(focus).toHaveCount(0);
    await expect(page.getByLabel("方格尺寸")).toBeVisible();
    expect(await page.evaluate(() => document.body.style.overflow)).not.toBe("hidden");
  });
}

for (const viewport of requiredViewports) {
  test(`15×15 stays within ${viewport.width}×${viewport.height}`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto("/child/modules/schulte-grid");
    await page.getByRole("button", { name: "更多设置" }).click();
    await page.getByLabel("方格尺寸").selectOption("15");

    const grid = page.getByRole("group", { name: "15乘15舒尔特方格" });
    await expect(grid.getByRole("button")).toHaveCount(225);
    const pageBounds = await page.evaluate(() => ({
      clientWidth: document.documentElement.clientWidth,
      scrollWidth: document.documentElement.scrollWidth,
    }));
    const gridBounds = await grid.boundingBox();

    expect(pageBounds.scrollWidth).toBeLessThanOrEqual(pageBounds.clientWidth);
    expect(gridBounds).not.toBeNull();
    if (!gridBounds) throw new Error("15×15 grid has no visible layout bounds");
    expect(gridBounds.x).toBeGreaterThanOrEqual(0);
    expect(gridBounds.x + gridBounds.width).toBeLessThanOrEqual(viewport.width + 1);
    expect(gridBounds.width).toBeGreaterThan(0);
    expect(gridBounds.height).toBeGreaterThan(0);
  });
}

test("15×15 contains the complete 1 through 225 range without duplicates", async ({ page }) => {
  await page.goto("/child/modules/schulte-grid");
  await page.getByRole("button", { name: "更多设置" }).click();
  await page.getByLabel("方格尺寸").selectOption("15");
  const grid = page.getByRole("group", { name: "15乘15舒尔特方格" });
  const values = await grid
    .locator("button")
    .evaluateAll((cells) => cells.map((cell) => Number(cell.textContent)));

  expect(values).toHaveLength(225);
  expect(new Set(values).size).toBe(225);
  expect(Math.min(...values)).toBe(1);
  expect(Math.max(...values)).toBe(225);
});

test("layout recalculates after the browser viewport changes", async ({ page }) => {
  await page.setViewportSize({ width: 1366, height: 768 });
  await page.goto("/child/modules/schulte-grid");
  await page.getByRole("button", { name: "更多设置" }).click();
  await page.getByLabel("方格尺寸").selectOption("15");
  const grid = page.getByRole("group", { name: "15乘15舒尔特方格" });
  const desktopWidth = (await grid.boundingBox())?.width;

  await page.setViewportSize({ width: 390, height: 844 });
  await expect.poll(async () => (await grid.boundingBox())?.width).not.toBe(desktopWidth);
  const mobileWidth = (await grid.boundingBox())?.width;
  expect(mobileWidth).toBeLessThanOrEqual(390);
});

test("small landscape screens display the orientation guidance", async ({ page }) => {
  await page.setViewportSize({ width: 844, height: 390 });
  await page.goto("/child/modules/schulte-grid");

  await expect(page.getByText("横屏空间较小，建议转为竖屏或进入全屏后训练。")).toBeVisible();
});

test("fullscreen can be entered and exited with Escape", async ({ page }) => {
  await page.goto("/child/modules/schulte-grid");
  await page.getByRole("button", { name: "进入全屏" }).click();
  await expect(page.getByRole("button", { name: "退出全屏" })).toBeVisible();

  await page.keyboard.press("Escape");
  await expect(page.getByRole("button", { name: "进入全屏" })).toBeVisible();
});

test("an administrator can disable a large grid size", async ({ page }) => {
  await useRole(page, "admin");
  await page.goto("/admin/modules/schulte-grid");
  await page.getByRole("switch", { name: /^启用 15×15/ }).click();
  await useRole(page, "child");
  await page.goto("/child/modules/schulte-grid");

  await page.getByRole("button", { name: "更多设置" }).click();
  await expect(page.getByRole("option", { name: "15×15" })).toBeDisabled();
});

test("a child can complete the first target of reverse mode", async ({ page }) => {
  await page.goto("/child/modules/schulte-grid");
  await page.getByRole("button", { name: "更多设置" }).click();
  await page.getByLabel("训练模式").selectOption("reverse-sequence");
  await expect(page.getByRole("button", { name: "数字 9" })).toBeVisible();
  await page.getByRole("button", { name: "开始训练" }).click();
  await page.getByRole("button", { name: "数字 9" }).click();
  await expect(page.getByRole("progressbar")).toHaveAttribute("value", "1");
});

test("an administrator can disable a training mode", async ({ page }) => {
  await useRole(page, "admin");
  await page.goto("/admin/modules/schulte-grid");
  await page.getByRole("switch", { name: /^启用 随机目标/ }).click();
  await useRole(page, "child");
  await page.goto("/child/modules/schulte-grid");

  await page.getByRole("button", { name: "更多设置" }).click();
  await expect(page.getByRole("option", { name: "随机目标" })).toBeDisabled();
});

test("a child cannot enter the admin portal or parent task status", async ({ page }) => {
  await page.goto("/admin");
  await expect(page.getByRole("heading", { name: "当前身份不能进入监护人中心" })).toBeVisible();

  await page.goto("/parent/tasks");
  await expect(page.getByRole("heading", { name: "当前身份不能进入监护人中心" })).toBeVisible();
});

test("a parent can deny a module and direct child access is blocked", async ({ page }) => {
  await useRole(page, "parent");
  await page.goto("/parent/modules");
  const arithmeticCard = page.locator('[data-module-id="arithmetic"]');
  const authorization = arithmeticCard.getByRole("switch", { name: /^允许儿童使用/ });

  if (!(await authorization.isChecked())) {
    await authorization.click();
    await expect(authorization).toBeChecked();
    await expect(authorization).toBeEnabled();
  }

  await authorization.click();
  await expect(authorization).not.toBeChecked();
  await expect(authorization).toBeEnabled();

  await useRole(page, "child");
  await page.goto("/child/modules/arithmetic");
  await expect(page.getByRole("heading", { name: "家长暂未开放这个训练" })).toBeVisible();

  await useRole(page, "parent");
  await page.goto("/parent/modules");
  const restoredAuthorization = page
    .locator('[data-module-id="arithmetic"]')
    .getByRole("switch", { name: /^允许儿童使用/ });
  if (!(await restoredAuthorization.isChecked())) {
    await restoredAuthorization.click();
    await expect(restoredAuthorization).toBeChecked();
    await expect(restoredAuthorization).toBeEnabled();
  }
});

test("the parent API does not expose module uninstall", async ({ page }) => {
  await useRole(page, "parent");
  const response = await page.request.delete("/api/parent-controls");
  expect(response.status()).toBe(405);
});
