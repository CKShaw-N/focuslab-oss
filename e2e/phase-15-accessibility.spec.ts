// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, test, type Page } from "@playwright/test";

async function useChildRole(page: Page): Promise<void> {
  const response = await page.request.put("/api/mock-session", { data: { role: "child" } });
  expect(response.ok()).toBe(true);
}

test.beforeEach(async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await useChildRole(page);
});

test("mobile navigation and theme controls retain names and touch targets", async ({ page }) => {
  await page.goto("/child");

  for (const name of ["宽松版", "紧凑版"] as const) {
    const option = page.getByRole("radio", { name });
    await expect(option).toBeVisible();
    const bounds = await option.boundingBox();
    expect(bounds?.height).toBeGreaterThanOrEqual(44);
  }

  await expect(page.locator(".portal-link")).toHaveCount(0);
  const guardianEntry = page.getByRole("button", { name: "打开监护人入口" });
  await expect(guardianEntry).toBeVisible();
  const guardianBounds = await guardianEntry.boundingBox();
  expect(guardianBounds?.height).toBeGreaterThanOrEqual(44);

  await expect(page.locator(".hero-training-card__action")).toBeInViewport();
});

test("mobile Schulte controls keep readable labels and stable action rows", async ({ page }) => {
  await page.goto("/child/modules/schulte-grid");

  // The start button on its own row, the two quiet options side by side under it.
  const actions = page.locator(".schulte-trainer__toolbar .button");
  await expect(actions).toHaveCount(3);
  const layouts = await actions.evaluateAll((buttons) =>
    buttons.map((button) => {
      const bounds = button.getBoundingClientRect();
      return {
        clientWidth: button.clientWidth,
        height: bounds.height,
        scrollWidth: button.scrollWidth,
        top: bounds.top,
      };
    }),
  );

  expect(layouts.every((layout) => layout.height >= 44)).toBe(true);
  expect(layouts.every((layout) => layout.scrollWidth <= layout.clientWidth)).toBe(true);
  expect(layouts[0]?.top).toBeLessThan(layouts[1]?.top ?? 0);
  expect(layouts[1]?.top).toBe(layouts[2]?.top);
});
