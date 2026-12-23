// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

"use client";

import { Icon, SegmentedControl } from "@/components/ui";
import type { VisualTheme } from "@/schemas/visual-theme";

import { useVisualTheme } from "./visual-theme-provider";

const visualThemeOptions = [
  { label: "宽松版", shortLabel: "宽松", value: "focus-rail" },
  { label: "紧凑版", shortLabel: "紧凑", value: "performance-matrix" },
] as const satisfies readonly {
  readonly label: string;
  readonly shortLabel: string;
  readonly value: VisualTheme;
}[];

export function VisualThemeSwitcher() {
  const { setTheme, theme } = useVisualTheme();

  return (
    <div className="visual-theme-switcher">
      <span className="visual-theme-switcher__label">
        <Icon name="palette" size="sm" />
        页面样式
      </span>
      <SegmentedControl
        ariaLabel="选择页面样式"
        options={visualThemeOptions}
        value={theme}
        onChange={setTheme}
      />
    </div>
  );
}
