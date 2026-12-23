// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import type { Locator, Page } from "@playwright/test";

/** Focus screens tuck pause, reset and exit behind a small handle. */
export async function showFocusControls(scope: Page | Locator): Promise<void> {
  const handle = scope.getByRole("button", { name: "显示控制按钮" });
  if (await handle.isVisible()) await handle.click();
}

/** Scratch notes on a focus screen stay in a closed drawer until opened. */
export async function openFocusNotes(scope: Page | Locator): Promise<void> {
  const drawer = scope.locator("details.focus-drawer").first();
  if (!(await drawer.evaluate((element) => (element as HTMLDetailsElement).open))) {
    await drawer.locator("summary").click();
  }
}

/** Records and backups sit in folded rows; open the one with this title. */
export async function openFold(scope: Page | Locator, title: string): Promise<void> {
  const fold = scope.locator("details.training-fold", { hasText: title }).first();
  if (!(await fold.evaluate((element) => (element as HTMLDetailsElement).open))) {
    await fold.locator("summary").click();
  }
}
