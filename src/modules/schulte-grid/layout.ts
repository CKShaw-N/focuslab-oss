// Copyright (c) 2026 CKShaw-N and FocusLab contributors
// SPDX-License-Identifier: MIT

import { schulteGridLayoutInputSchema } from "./schemas";
import type { SchulteGridLayout } from "./types";

function clamp(value: number, minimum: number, maximum: number): number {
  return Math.min(maximum, Math.max(minimum, value));
}

function roundToHundredth(value: number): number {
  return Math.round(value * 100) / 100;
}

export function calculateSchulteGridLayout(input: unknown): SchulteGridLayout {
  const values = schulteGridLayoutInputSchema.parse(input);
  const horizontalInset = values.fullscreen ? 32 : 16;
  const verticalInset = values.fullscreen ? 190 : 80;
  const widthBudget = Math.max(
    240,
    Math.min(values.viewportWidth, values.availableWidth) - horizontalInset,
  );
  const heightBudget = Math.max(240, values.viewportHeight - verticalInset);
  const containerSize = Math.floor(Math.min(widthBudget, heightBudget, 960));
  const padding = roundToHundredth(
    values.size >= 15 ? clamp(containerSize * 0.006, 3, 6) : clamp(containerSize * 0.012, 5, 12),
  );
  const gap = roundToHundredth(
    values.size >= 15
      ? clamp(containerSize * 0.002, 1, 2)
      : values.size >= 10
        ? clamp(containerSize * 0.004, 1.5, 4)
        : values.size >= 8
          ? clamp(containerSize * 0.006, 2, 6)
          : clamp(containerSize * 0.012, 4, 10),
  );
  const cellSize = roundToHundredth(
    (containerSize - padding * 2 - gap * (values.size - 1)) / values.size,
  );
  const fontScale = values.size >= 15 ? 0.34 : values.size >= 10 ? 0.38 : 0.46;
  const fontSize = roundToHundredth(clamp(cellSize * fontScale, 10, 36));

  return Object.freeze({ containerSize, cellSize, fontSize, gap, padding });
}
