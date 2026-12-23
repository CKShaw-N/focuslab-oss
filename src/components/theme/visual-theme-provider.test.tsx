// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { render, screen } from "@testing-library/react";
import userEvent from "@testing-library/user-event";
import { beforeEach, describe, expect, it } from "vitest";

import {
  VISUAL_THEME_STORAGE_KEY,
  VisualThemeProvider,
  useVisualTheme,
} from "./visual-theme-provider";

function ThemeProbe() {
  const { setTheme, theme } = useVisualTheme();
  return (
    <button type="button" onClick={() => setTheme("performance-matrix")}>
      当前皮肤：{theme}
    </button>
  );
}

describe("VisualThemeProvider", () => {
  beforeEach(() => {
    localStorage.clear();
    document.documentElement.dataset.theme = "focus-rail";
  });

  it("loads a validated persisted theme", () => {
    localStorage.setItem(VISUAL_THEME_STORAGE_KEY, "performance-matrix");
    render(
      <VisualThemeProvider>
        <ThemeProbe />
      </VisualThemeProvider>,
    );

    expect(screen.getByRole("button")).toHaveTextContent("performance-matrix");
    expect(document.documentElement).toHaveAttribute("data-theme", "performance-matrix");
  });

  it("falls back for invalid storage and persists an explicit switch", async () => {
    const user = userEvent.setup();
    localStorage.setItem(VISUAL_THEME_STORAGE_KEY, "unsafe-theme");
    render(
      <VisualThemeProvider>
        <ThemeProbe />
      </VisualThemeProvider>,
    );

    const trigger = screen.getByRole("button", { name: /focus-rail/ });
    await user.click(trigger);

    expect(localStorage.getItem(VISUAL_THEME_STORAGE_KEY)).toBe("performance-matrix");
    expect(document.documentElement).toHaveAttribute("data-theme", "performance-matrix");
  });
});
