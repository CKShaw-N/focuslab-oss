"use client";

import { Icon, SegmentedControl } from "@/components/ui";
import type { VisualTheme } from "@/schemas/visual-theme";

import { useVisualTheme } from "./visual-theme-provider";

const visualThemeOptions = [
  { label: "聚焦轨道", shortLabel: "轨道", value: "focus-rail" },
  { label: "性能矩阵", shortLabel: "矩阵", value: "performance-matrix" },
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
        视觉皮肤
      </span>
      <SegmentedControl
        ariaLabel="选择视觉皮肤"
        options={visualThemeOptions}
        value={theme}
        onChange={setTheme}
      />
    </div>
  );
}
