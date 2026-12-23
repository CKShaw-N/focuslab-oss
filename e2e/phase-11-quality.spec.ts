// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { expect, test, type Page } from "@playwright/test";

import { flashcardRepositoryEnvelopeSchema } from "../src/modules/flashcards/schemas";
import { schulteRepositoryEnvelopeSchema } from "../src/modules/schulte-grid/schemas";

const FLASHCARD_STORAGE_KEY = "focuslab.flashcards.v1";
const SCHULTE_STORAGE_KEY = "focuslab.schulte-grid.v1";

async function useRole(page: Page, role: "child" | "parent" | "admin"): Promise<void> {
  const response = await page.request.put("/api/mock-session", { data: { role } });
  expect(response.ok()).toBe(true);
}

function moduleCard(page: Page, moduleId: string) {
  return page.locator(".module-management-card").filter({
    has: page.locator("code", { hasText: new RegExp(`^${moduleId}$`) }),
  });
}

test("an administrator toggle removes a module from the child home", async ({ page }) => {
  await useRole(page, "admin");
  await page.goto("/admin/modules");

  const card = moduleCard(page, "flashcards");
  const enabledSwitch = card.getByRole("switch", { name: /^启用模块/ });
  await expect(enabledSwitch).toBeChecked();
  await enabledSwitch.click();
  await expect(enabledSwitch).not.toBeChecked();

  await useRole(page, "child");
  await page.goto("/child");
  await expect(page.locator('a[href="/child/modules/flashcards"]')).toHaveCount(0);
});

test("a parent can deny 15×15 while retaining other Schulte sizes", async ({ page }) => {
  await useRole(page, "parent");
  await page.goto("/parent/modules");

  const card = page.locator('[data-module-id="schulte-grid"]');
  const sizeSwitch = card.getByRole("switch", { name: "15×15" });
  if (!(await sizeSwitch.isChecked())) {
    await sizeSwitch.click();
    await expect(sizeSwitch).toBeChecked();
  }
  await sizeSwitch.click();
  await expect(sizeSwitch).not.toBeChecked();

  await useRole(page, "child");
  await page.goto("/child/modules/schulte-grid");
  await page.getByRole("button", { name: "更多设置" }).click();
  await expect(page.getByRole("option", { name: "15×15" })).toBeDisabled();

  await useRole(page, "parent");
  await page.goto("/parent/modules");
  const restoreSwitch = page
    .locator('[data-module-id="schulte-grid"]')
    .getByRole("switch", { name: "15×15" });
  if (!(await restoreSwitch.isChecked())) {
    await restoreSwitch.click();
    await expect(restoreSwitch).toBeChecked();
  }
});

test("a completed 15×15 session is saved as a validated record", async ({ page }) => {
  await page.addInitScript(
    (storageKey) => window.localStorage.removeItem(storageKey),
    SCHULTE_STORAGE_KEY,
  );
  await useRole(page, "child");
  await page.goto("/child/modules/schulte-grid");
  await page.getByRole("button", { name: "更多设置" }).click();
  await page.getByLabel("方格尺寸").selectOption("15");
  await page.getByRole("button", { name: "开始训练" }).click();

  const grid = page.locator(".schulte-grid");
  await grid.locator("button").evaluateAll(async (buttons) => {
    for (let target = 1; target <= 225; target += 1) {
      const button = buttons.find((candidate) => candidate.textContent?.trim() === String(target));
      if (!(button instanceof HTMLButtonElement)) {
        throw new Error(`Missing Schulte cell ${target}`);
      }
      button.click();
      await new Promise<void>((resolve) => requestAnimationFrame(() => resolve()));
    }
  });

  await expect(page.getByRole("heading", { name: "做完啦！" })).toBeVisible();
  await expect(page.getByText("成绩已自动保存")).toBeVisible();

  const raw = await page.evaluate(
    (storageKey) => window.localStorage.getItem(storageKey),
    SCHULTE_STORAGE_KEY,
  );
  expect(raw).not.toBeNull();
  const envelope = schulteRepositoryEnvelopeSchema.parse(JSON.parse(raw ?? "null") as unknown);
  expect(envelope.records[0]).toMatchObject({
    gridSize: 15,
    correctClicks: 225,
    accuracy: 100,
  });
});

test("uninstalling a module retains its validated learning history", async ({ page }) => {
  const historicalEnvelope = flashcardRepositoryEnvelopeSchema.parse({
    schemaVersion: 1,
    decks: [],
    cards: [],
    reviewRecords: [
      {
        id: "phase-11-history",
        cardId: "historical-card",
        deckId: "historical-deck",
        rating: "good",
        reviewedAt: "2026-07-16T00:00:00.000Z",
        previousReviewAt: "2026-07-15T00:00:00.000Z",
        nextReviewAt: "2026-07-19T00:00:00.000Z",
        intervalMinutes: 4_320,
        familiarityBefore: 0,
        familiarityAfter: 1,
      },
    ],
  });
  await page.addInitScript(({ key, value }) => window.localStorage.setItem(key, value), {
    key: FLASHCARD_STORAGE_KEY,
    value: JSON.stringify(historicalEnvelope),
  });

  await useRole(page, "admin");
  await page.goto("/admin/modules");
  const card = moduleCard(page, "flashcards");
  await card.getByRole("button", { name: /卸载模块/ }).click();
  await page.getByRole("dialog").getByRole("button", { name: "确认卸载" }).click();
  await expect(card.locator(".badge--danger").filter({ hasText: /^已卸载$/ })).toBeVisible();

  const raw = await page.evaluate(
    (storageKey) => window.localStorage.getItem(storageKey),
    FLASHCARD_STORAGE_KEY,
  );
  expect(raw).not.toBeNull();
  const retained = flashcardRepositoryEnvelopeSchema.parse(JSON.parse(raw ?? "null") as unknown);
  expect(retained.reviewRecords).toContainEqual(
    expect.objectContaining({ id: "phase-11-history" }),
  );
});

test("loading remains announced on a slow permission request and skip navigation works", async ({
  page,
}) => {
  await useRole(page, "child");
  let releaseAccess!: () => void;
  const accessHeld = new Promise<void>((resolve) => {
    releaseAccess = resolve;
  });
  await page.route("**/api/child-access", async (route) => {
    await accessHeld;
    await route.continue();
  });

  try {
    await page.goto("/child/modules/arithmetic");
    await expect(page.getByRole("status").filter({ hasText: "正在打开训练" })).toBeVisible();
    await expect(page.getByRole("heading", { name: "心算训练" })).toHaveCount(0);
  } finally {
    releaseAccess();
  }
  await expect(page.getByRole("heading", { name: "心算训练" })).toBeVisible();

  await page.keyboard.press("Home");
  await page.keyboard.press("Tab");
  const skipLink = page.getByRole("link", { name: "跳到主要内容" });
  await expect(skipLink).toBeFocused();
  await skipLink.press("Enter");
  await expect(page.locator("#main-content")).toBeFocused();
});
